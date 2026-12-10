import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../ai/authHeaders', () => ({
  NotSignedInError: class extends Error {},
  getAuthHeaders: async () => ({ Authorization: 'Bearer test' }),
}));

// The saved copies of the answers (Firestore), simulated.
const jobs = vi.hoisted(() => ({
  readJob: vi.fn(),
  watchJob: vi.fn(),
  discardJob: vi.fn(),
}));
vi.mock('../ai/jobs', () => jobs);

const { callFlow, JOB_DEADLINE_MS } = await import('../ai/client');
const { AiError } = await import('../ai/errors');

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

const fetchMock = vi.fn<typeof fetch>();

/** A job watch the test resolves by hand (the server saving the answer). */
function controllableWatch() {
  let resolve: (value: unknown) => void = () => undefined;
  const result = new Promise((r) => (resolve = r));
  jobs.watchJob.mockReturnValue({ result, stop: () => resolve(null), isUnavailable: () => false });
  return (outcome: unknown) => resolve(outcome);
}

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  jobs.readJob.mockReset().mockResolvedValue(null);
  jobs.discardJob.mockReset();
  jobs.watchJob.mockReset();
  controllableWatch();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const call = (options = {}) => callFlow('rewriteText', { prompt: 'Réécris' } as never, options);
const jobHeader = (index = 0) => new Headers(fetchMock.mock.calls[index][1]?.headers).get('X-AI-Job-Id');

describe('callFlow', () => {
  it('returns the flow output, sent as a job, and drops its saved copy', async () => {
    fetchMock.mockResolvedValueOnce(json(200, 'texte'));
    await expect(call()).resolves.toBe('texte');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/genkit/rewriteText');
    expect(jobHeader()).toMatch(/^[0-9a-f-]{36}$/);
    expect(jobs.discardJob).toHaveBeenCalledWith(jobHeader());
  });

  it('does not retry a quota error and keeps its code and Retry-After', async () => {
    fetchMock.mockResolvedValue(json(429, { code: 'AI_QUOTA', error: 'Quota', requestId: 'r1' }, { 'Retry-After': '30' }));
    const error = await call().catch((e: unknown) => e);
    expect(error).toBeInstanceOf(AiError);
    expect(error).toMatchObject({ code: 'AI_QUOTA', retryAfterSeconds: 30, requestId: 'r1' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once on 503', async () => {
    fetchMock.mockResolvedValueOnce(json(503, { code: 'AI_UNAVAILABLE', error: 'x' })).mockResolvedValueOnce(json(200, 'ok'));
    const pending = call();
    await vi.advanceTimersByTimeAsync(1500);
    await expect(pending).resolves.toBe('ok');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('picks the answer up from its saved copy when the connection drops mid-answer', async () => {
    const save = controllableWatch();
    fetchMock.mockRejectedValueOnce(new TypeError('Load failed'));
    const waiting = vi.fn();
    const pending = call({ onWaiting: waiting });
    await vi.advanceTimersByTimeAsync(10);
    expect(waiting).toHaveBeenLastCalledWith('reconnecting');
    save({ status: 'done', output: 'réponse finie sans moi' });
    await expect(pending).resolves.toBe('réponse finie sans moi');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(waiting).toHaveBeenLastCalledWith(null);
  });

  it('uses the saved copy when it arrives before the HTTP answer (app back from the background)', async () => {
    const save = controllableWatch();
    fetchMock.mockReturnValueOnce(new Promise(() => undefined));
    const pending = call();
    save({ status: 'done', output: 'déjà prêt' });
    await expect(pending).resolves.toBe('déjà prêt');
  });

  it('asks once more, with the same job, when no answer was saved by the deadline', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Load failed')).mockResolvedValueOnce(json(200, 'deuxième essai'));
    const pending = call();
    await vi.advanceTimersByTimeAsync(JOB_DEADLINE_MS + 10);
    await expect(pending).resolves.toBe('deuxième essai');
    expect(jobs.readJob).toHaveBeenCalledTimes(1);
    expect(jobHeader(1)).toBe(jobHeader(0));
  });

  it('asks again at once when saved answers are not available (rules not deployed)', async () => {
    jobs.watchJob.mockReturnValue({ result: Promise.resolve(null), stop: () => undefined, isUnavailable: () => true });
    fetchMock.mockRejectedValueOnce(new TypeError('Load failed')).mockResolvedValueOnce(json(200, 'tout de suite'));
    await expect(call()).resolves.toBe('tout de suite');
    expect(jobs.readJob).not.toHaveBeenCalled();
  });

  it('turns a saved error into an AiError', async () => {
    const save = controllableWatch();
    fetchMock.mockRejectedValueOnce(new TypeError('Load failed'));
    const pending = call().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(10);
    save({ status: 'error', code: 'AI_QUOTA' });
    expect(await pending).toMatchObject({ code: 'AI_QUOTA' });
  });

  it('resumes from an answer saved while the app was closed, without asking again', async () => {
    jobs.readJob.mockResolvedValueOnce({ status: 'done', output: 'gardé au chaud' });
    await expect(call({ jobId: '11111111-1111-4111-8111-111111111111', resume: true })).resolves.toBe('gardé au chaud');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(jobs.discardJob).toHaveBeenCalledWith('11111111-1111-4111-8111-111111111111');
  });

  it('waits for the connection before sending when offline', async () => {
    const win = new EventTarget();
    vi.stubGlobal('window', win);
    vi.stubGlobal('navigator', { onLine: false });
    fetchMock.mockResolvedValueOnce(json(200, 'envoyé au retour'));
    const waiting = vi.fn();
    const pending = call({ onWaiting: waiting });
    await vi.advanceTimersByTimeAsync(5000);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(waiting).toHaveBeenLastCalledWith('offline');
    vi.stubGlobal('navigator', { onLine: true });
    win.dispatchEvent(new Event('online'));
    await expect(pending).resolves.toBe('envoyé au retour');
    expect(waiting).toHaveBeenLastCalledWith(null);
  });

  it('stops waiting when cancelled', async () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { onLine: false });
    const controller = new AbortController();
    const pending = call({ signal: controller.signal }).catch((e: unknown) => e);
    controller.abort();
    expect(await pending).toBeInstanceOf(DOMException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('keeps images out of jobs and retries their network failure once', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    const pending = callFlow('characterImage', { prompt: 'x' }).catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await pending).toMatchObject({ code: 'NETWORK' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(jobHeader()).toBeNull();
    expect(jobs.watchJob).not.toHaveBeenCalled();
  });

  it('maps a non-JSON error page through its status', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 401 }));
    expect(await call().catch((e: unknown) => e)).toMatchObject({ code: 'AUTH_REQUIRED' });
  });
});
