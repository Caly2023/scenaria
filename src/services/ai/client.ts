import type { FlowInput, FlowName, FlowOutput } from './server/contracts';
import { AI_ERROR_CODES, AiError, type AiErrorCode } from './errors';
import { getAuthHeaders, NotSignedInError } from './authHeaders';

/**
 * Calls a server flow. Typed by the flow contracts (types only: no schema
 * code reaches the browser). Throws `AiError` on any failure.
 *
 * Model errors are never retried here: the server already falls back across
 * models. One retry is allowed for a network failure or a 503, after 1.5 s.
 */
export async function callFlow<K extends FlowName>(
  name: K,
  input: FlowInput<K>,
  options: { signal?: AbortSignal } = {},
): Promise<FlowOutput<K>> {
  try {
    return await attempt(name, input, options.signal);
  } catch (error) {
    if (!isRetryable(error) || options.signal?.aborted) throw error;
    await delay(1500, options.signal);
    return attempt(name, input, options.signal);
  }
}

function isRetryable(error: unknown): boolean {
  return error instanceof AiError && (error.code === 'NETWORK' || error.status === 503);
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

async function attempt<K extends FlowName>(name: K, input: FlowInput<K>, signal?: AbortSignal): Promise<FlowOutput<K>> {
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
      headers: { 'Content-Type': 'application/json', ...headers },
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
