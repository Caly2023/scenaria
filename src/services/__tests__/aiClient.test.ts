import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../ai/authHeaders', () => ({
  NotSignedInError: class extends Error {},
  getAuthHeaders: async () => ({ Authorization: 'Bearer test' }),
}));

const { callFlow } = await import('../ai/client');
const { AiError } = await import('../ai/errors');

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

const fetchMock = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.useFakeTimers();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const call = () => callFlow('rewriteText', { prompt: 'Réécris' } as never);

describe('callFlow', () => {
  it('returns the flow output', async () => {
    fetchMock.mockResolvedValueOnce(json(200, 'texte'));
    await expect(call()).resolves.toBe('texte');
    expect(fetchMock.mock.calls[0][0]).toBe('/api/genkit/rewriteText');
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

  it('retries a network failure only once', async () => {
    fetchMock.mockRejectedValue(new TypeError('offline'));
    const pending = call().catch((e: unknown) => e);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await pending).toMatchObject({ code: 'NETWORK' });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps a non-JSON error page through its status', async () => {
    fetchMock.mockResolvedValueOnce(new Response('<html>', { status: 401 }));
    expect(await call().catch((e: unknown) => e)).toMatchObject({ code: 'AUTH_REQUIRED' });
  });
});
