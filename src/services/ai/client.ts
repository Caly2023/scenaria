import type { FlowInput, FlowName, FlowOutput } from './server/contracts';
import { AI_ERROR_CODES, AiError, type AiErrorCode } from './errors';
import { getAuthHeaders, NotSignedInError } from './authHeaders';
import * as jobs from './jobs';

/** What the user waits for when the answer does not come right away. */
export type FlowWaiting =
  /** No network: the request leaves as soon as the connection comes back. */
  | 'offline'
  /** The connection dropped mid-answer: the server finishes it and the app picks it up. */
  | 'reconnecting';

export interface CallFlowOptions {
  signal?: AbortSignal;
  /** Job id to use (e.g. kept with a conversation, to pick the answer up after a restart). */
  jobId?: string;
  /** First look for an answer already saved under `jobId` (the app was closed while waiting). */
  resume?: boolean;
  /** Tells the UI why it is waiting; null once the request is on its way again. */
  onWaiting?: (reason: FlowWaiting | null) => void;
}

/** Images are too large to keep as a job: they are only answered over HTTP. */
const NOT_DURABLE: ReadonlySet<FlowName> = new Set<FlowName>(['characterImage']);

/** The server stops a job after its route's maxDuration (120 s); a little margin on top. */
export const JOB_DEADLINE_MS = 125_000;

/**
 * Calls a server flow. Typed by the flow contracts (types only: no schema
 * code reaches the browser). Throws `AiError` on any failure.
 *
 * Text flows run as jobs (see ./jobs.ts): offline, the request waits for the
 * connection; if the connection drops mid-answer (or the app is left), the
 * server still finishes and the answer is read back from Firestore. Model
 * errors are never retried here: the server already falls back across models.
 * One retry is allowed for a 503, after 1.5 s.
 */
export async function callFlow<K extends FlowName>(name: K, input: FlowInput<K>, options: CallFlowOptions = {}): Promise<FlowOutput<K>> {
  const { signal } = options;
  if (NOT_DURABLE.has(name)) return withRetry(() => attempt(name, input, signal), signal, isRetryableImage);

  const jobId = options.jobId ?? crypto.randomUUID();
  if (options.resume) {
    const saved = await jobs.readJob(jobId);
    if (saved) return settle<K>(saved, jobId);
  }

  await waitForNetwork(options);
  signal?.throwIfAborted();
  const sentAt = Date.now();
  const watch = jobs.watchJob(jobId, signal);
  try {
    // Whichever comes first: the HTTP answer, or its copy saved by the server.
    const first = await Promise.race([
      withRetry(() => attempt(name, input, signal, jobId), signal).then((output) => ({ via: 'http' as const, output })),
      watch.result.then((outcome) => (outcome ? { via: 'job' as const, outcome } : new Promise<never>(() => undefined))),
    ]);
    if (first.via === 'job') return settle<K>(first.outcome, jobId);
    jobs.discardJob(jobId);
    return first.output;
  } catch (error) {
    if (signal?.aborted || !(error instanceof AiError) || error.code !== 'NETWORK') throw error;
    // The request may have reached the server: wait for its saved answer, at
    // most until the server is done with it, then ask once more.
    options.onWaiting?.('reconnecting');
    const saved = watch.isUnavailable()
      ? null
      : await Promise.race([watch.result, untilDeadline(sentAt + JOB_DEADLINE_MS, jobId, signal)]);
    if (saved) {
      options.onWaiting?.(null);
      return settle<K>(saved, jobId);
    }
    if (signal?.aborted) throw error;
    await waitForNetwork(options);
    options.onWaiting?.(null);
    const output = await attempt(name, input, signal, jobId);
    jobs.discardJob(jobId);
    return output;
  } finally {
    watch.stop();
  }
}

// Imported up front (not lazily): it must be there when the network is not.
function settle<K extends FlowName>(outcome: jobs.JobOutcome, jobId: string): FlowOutput<K> {
  jobs.discardJob(jobId);
  if (outcome.status === 'done') return outcome.output as FlowOutput<K>;
  throw new AiError(outcome.code, 'The saved answer is an error');
}

/**
 * Resolves once the deadline has passed while online (null, or the saved
 * answer read from the server). Time spent in the background counts: a phone
 * back after ten minutes checks at once.
 */
async function untilDeadline(deadline: number, jobId: string, signal?: AbortSignal) {
  await delay(Math.max(0, deadline - Date.now()), signal).catch(() => undefined);
  if (signal?.aborted) return null;
  await waitForNetwork({ signal });
  return signal?.aborted ? null : jobs.readJob(jobId);
}

/** Resolves when the browser is online (at once if it is). */
function waitForNetwork({ signal, onWaiting }: Pick<CallFlowOptions, 'signal' | 'onWaiting'>): Promise<void> {
  if (typeof navigator === 'undefined' || navigator.onLine !== false || signal?.aborted) return Promise.resolve();
  onWaiting?.('offline');
  return new Promise((resolve) => {
    const done = () => {
      window.removeEventListener('online', done);
      signal?.removeEventListener('abort', done);
      onWaiting?.(null);
      resolve();
    };
    window.addEventListener('online', done);
    signal?.addEventListener('abort', done, { once: true });
  });
}

async function withRetry<T>(run: () => Promise<T>, signal?: AbortSignal, retryable = isRetryable): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!retryable(error) || signal?.aborted) throw error;
    await delay(1500, signal);
    return run();
  }
}

/** Jobs: a dropped connection is handled by the job, only a 503 is retried. */
function isRetryable(error: unknown): boolean {
  return error instanceof AiError && error.status === 503;
}

/** Images are not jobs: a network failure is retried once too. */
function isRetryableImage(error: unknown): boolean {
  return isRetryable(error) || (error instanceof AiError && error.code === 'NETWORK');
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason instanceof Error ? signal.reason : new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

async function attempt<K extends FlowName>(name: K, input: FlowInput<K>, signal?: AbortSignal, jobId?: string): Promise<FlowOutput<K>> {
  let headers: Record<string, string>;
  try {
    headers = await getAuthHeaders();
  } catch (error) {
    if (error instanceof NotSignedInError) throw new AiError('AUTH_REQUIRED', error.message, { status: 401, cause: error });
    throw error;
  }

  let response: Response;
  try {
    response = await fetch(`/api/genkit/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers, ...(jobId ? { 'X-AI-Job-Id': jobId } : {}) },
      body: JSON.stringify(input),
      signal,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new AiError('NETWORK', 'Network request failed', { cause: error });
  }

  if (response.ok) return (await response.json()) as FlowOutput<K>;
  throw await toAiError(response);
}

async function toAiError(response: Response): Promise<AiError> {
  let body: { code?: unknown; error?: unknown; requestId?: unknown } = {};
  try {
    body = (await response.json()) as typeof body;
  } catch {
    // Non-JSON error page (proxy, timeout): fall back to the HTTP status.
  }
  const code = AI_ERROR_CODES.includes(body.code as AiErrorCode) ? (body.code as AiErrorCode) : codeForStatus(response.status);
  const retryAfter = Number(response.headers.get('retry-after'));
  return new AiError(code, typeof body.error === 'string' ? body.error : `HTTP ${response.status}`, {
    status: response.status,
    retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
    requestId: typeof body.requestId === 'string' ? body.requestId : undefined,
  });
}

function codeForStatus(status: number): AiErrorCode {
  if (status === 401) return 'AUTH_REQUIRED';
  if (status === 429) return 'RATE_LIMITED';
  if (status === 503 || status === 504) return 'AI_UNAVAILABLE';
  if (status === 400 || status === 413) return 'INVALID_INPUT';
  return 'AI_ERROR';
}
