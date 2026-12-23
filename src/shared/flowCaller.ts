import { AI_ERROR_CODES, AiError, type AiErrorCode } from './aiErrors';

/**
 * RESILIENT FLOW CALLS — shared by the web and mobile apps.
 *
 * Text flows run as jobs: the server finishes them even if the app leaves and
 * saves the outcome at users/{uid}/aiJobs/{jobId} (src/lib/server/aiJobs.ts).
 * So: offline, the request waits for the network; the HTTP answer or its saved
 * copy is used, whichever comes first; after a dropped connection the saved
 * copy is awaited until the server's deadline, then the request is sent once
 * more with the same job. Model errors are never retried here (the server
 * already falls back across models); a 503 is retried once after 1.5 s.
 *
 * Everything that depends on the platform is injected (see FlowCallerDeps).
 */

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

export type JobOutcome = { status: 'done'; output: unknown } | { status: 'error'; code: AiErrorCode };

export interface JobWatch {
  /** The saved outcome as soon as the server writes it; null if it cannot be watched or once stopped. */
  result: Promise<JobOutcome | null>;
  stop: () => void;
  /** True when the copy cannot be watched (signed out, rules not deployed): no point waiting for it. */
  isUnavailable: () => boolean;
}

/**
 * Where the server's saved answers live (Firestore on both apps).
 * @public
 */
export interface JobStore {
  watch: (jobId: string, signal?: AbortSignal) => JobWatch;
  /** One read from the server (not a cache): the saved outcome, or null. Never rejects. */
  read: (jobId: string) => Promise<JobOutcome | null>;
  /** The answer was used: its copy is no longer needed. Never rejects. */
  discard: (jobId: string) => void;
}

/** @public Used by the mobile app. */
export interface NetworkStatus {
  /** True only when the platform is sure there is no connection. */
  isOffline: () => boolean;
  /** Resolves when the connection is back, or when `signal` aborts. */
  waitUntilOnline: (signal?: AbortSignal) => Promise<void>;
}

export interface FlowCallerDeps<Name extends string> {
  /** URL of a flow, e.g. `/api/genkit/discoveryChat` or `https://…/api/genkit/discoveryChat`. */
  endpoint: (name: Name) => string;
  /** The signed-in user's headers; throws `AiError('AUTH_REQUIRED')` when signed out. */
  getAuthHeaders: () => Promise<Record<string, string>>;
  jobs: JobStore;
  network: NetworkStatus;
  newJobId: () => string;
  /** Flows too large to keep as a job (images): plain HTTP, network failures retried once. */
  notDurable?: ReadonlySet<Name>;
  fetch?: typeof fetch;
}

/** The server stops a job after its route's maxDuration (120 s); a little margin on top. */
export const JOB_DEADLINE_MS = 125_000;

/** Reads a saved job document (Firestore data); null while it is not a finished job. */
export function parseJob(data: Record<string, unknown> | undefined): JobOutcome | null {
  if (!data) return null;
  if (data.status === 'done' && typeof data.output === 'string') {
    try {
      return { status: 'done', output: JSON.parse(data.output) as unknown };
    } catch {
      return null;
    }
  }
  if (data.status === 'error') {
    const code = AI_ERROR_CODES.includes(data.code as AiErrorCode) ? (data.code as AiErrorCode) : 'AI_ERROR';
    return { status: 'error', code };
  }
  return null;
}

type FlowMap<Name extends string> = Record<Name, { input: unknown; output: unknown }>;

export function createFlowCaller<Flows extends FlowMap<keyof Flows & string>>(deps: FlowCallerDeps<keyof Flows & string>) {
  type Name = keyof Flows & string;
  const doFetch = (...args: Parameters<typeof fetch>) => (deps.fetch ?? fetch)(...args);

  async function attempt(name: Name, input: unknown, signal?: AbortSignal, jobId?: string): Promise<unknown> {
    const headers = await deps.getAuthHeaders();
    let response: Response;
    try {
      response = await doFetch(deps.endpoint(name), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...headers, ...(jobId ? { 'X-AI-Job-Id': jobId } : {}) },
        body: JSON.stringify(input),
        signal,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new AiError('NETWORK', 'Network request failed', { cause: error });
    }
    if (response.ok) return (await response.json()) as unknown;
    throw await toAiError(response);
  }

  /** Resolves when online (at once if it is), telling the UI while it waits. */
  async function waitForNetwork({ signal, onWaiting }: Pick<CallFlowOptions, 'signal' | 'onWaiting'>): Promise<void> {
    if (!deps.network.isOffline() || signal?.aborted) return;
    onWaiting?.('offline');
    await deps.network.waitUntilOnline(signal);
    onWaiting?.(null);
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
    return signal?.aborted ? null : deps.jobs.read(jobId);
  }

  function settle(outcome: JobOutcome, jobId: string): unknown {
    deps.jobs.discard(jobId);
    if (outcome.status === 'done') return outcome.output;
    throw new AiError(outcome.code, 'The saved answer is an error');
  }

  async function callDurable(name: Name, input: unknown, options: CallFlowOptions): Promise<unknown> {
    const { signal } = options;
    const jobId = options.jobId ?? deps.newJobId();
    if (options.resume) {
      const saved = await deps.jobs.read(jobId);
      if (saved) return settle(saved, jobId);
    }

    await waitForNetwork(options);
    throwIfAborted(signal);
    const sentAt = Date.now();
    const watch = deps.jobs.watch(jobId, signal);
    try {
      // Whichever comes first: the HTTP answer, or its copy saved by the server.
      const first = await Promise.race([
        withRetry(() => attempt(name, input, signal, jobId), signal).then((output) => ({ via: 'http' as const, output })),
        watch.result.then((outcome) => (outcome ? { via: 'job' as const, outcome } : new Promise<never>(() => undefined))),
      ]);
      if (first.via === 'job') return settle(first.outcome, jobId);
      deps.jobs.discard(jobId);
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
        return settle(saved, jobId);
      }
      if (signal?.aborted) throw error;
      await waitForNetwork(options);
      options.onWaiting?.(null);
      const output = await attempt(name, input, signal, jobId);
      deps.jobs.discard(jobId);
      return output;
    } finally {
      watch.stop();
    }
  }

  /** Calls a server flow. Throws `AiError` on any failure (see the module comment). */
  return async function callFlow<K extends Name>(name: K, input: Flows[K]['input'], options: CallFlowOptions = {}): Promise<Flows[K]['output']> {
    if (deps.notDurable?.has(name)) {
      return withRetry(() => attempt(name, input, options.signal), options.signal, isRetryableNotDurable);
    }
    return callDurable(name, input, options);
  };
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

/** Not a job: a network failure is retried once too. */
function isRetryableNotDurable(error: unknown): boolean {
  return isRetryable(error) || (error instanceof AiError && error.code === 'NETWORK');
}

function abortReason(signal: AbortSignal): Error {
  if (signal.reason instanceof Error) return signal.reason;
  return Object.assign(new Error('Aborted'), { name: 'AbortError' });
}

function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw abortReason(signal);
}

function delay(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortReason(signal));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(abortReason(signal));
      },
      { once: true },
    );
  });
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
