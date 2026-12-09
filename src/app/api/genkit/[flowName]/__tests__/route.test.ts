import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';

const flowMock = vi.fn();
const verifyMock = vi.fn();

vi.mock('@/services/ai/flows', () => ({
  flows: {
    genericGemini: (input: unknown) => flowMock(input),
    generateCharacterImage: (input: unknown) => flowMock(input),
  },
}));

vi.mock('@/lib/server/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/server/auth')>();
  return { ...actual, verifyFirebaseIdToken: (token: string) => verifyMock(token) };
});

const { POST } = await import('../route');
const { AuthError } = await import('@/lib/server/auth');

function call(flowName: string, init: { body?: string; token?: string | null; headers?: Record<string, string> } = {}) {
  const headers: Record<string, string> = { 'content-type': 'application/json', ...init.headers };
  if (init.token !== null) headers.authorization = `Bearer ${init.token ?? 'good-token'}`;
  const request = new NextRequest(`http://localhost/api/genkit/${flowName}`, {
    method: 'POST',
    headers,
    body: init.body ?? JSON.stringify({ prompt: 'hello' }),
  });
  return POST(request, { params: Promise.resolve({ flowName }) });
}

let uidCounter = 0;

beforeEach(() => {
  flowMock.mockReset();
  verifyMock.mockReset();
  // A fresh user per test so rate limits do not leak between tests.
  const uid = `user-${++uidCounter}`;
  verifyMock.mockImplementation(async (token: string) => {
    if (token !== 'good-token') throw new AuthError('Invalid or expired authentication token');
    return { uid };
  });
});

describe('POST /api/genkit/[flowName]', () => {
  it('runs the flow for an authenticated user', async () => {
    flowMock.mockResolvedValue({ text: 'ok' });
    const res = await call('genericGemini');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ text: 'ok' });
    expect(flowMock).toHaveBeenCalledWith({ prompt: 'hello' });
  });

  it('rejects requests without a token', async () => {
    const res = await call('genericGemini', { token: null });
    expect(res.status).toBe(401);
    expect(flowMock).not.toHaveBeenCalled();
  });

  it('rejects requests with an invalid token', async () => {
    const res = await call('genericGemini', { token: 'forged' });
    expect(res.status).toBe(401);
    expect(flowMock).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown flow, including inherited object keys', async () => {
    expect((await call('nope')).status).toBe(404);
    expect((await call('constructor')).status).toBe(404);
    expect((await call('__proto__')).status).toBe(404);
  });

  it('rejects oversized bodies', async () => {
    const big = JSON.stringify({ prompt: 'x'.repeat(2 * 1024 * 1024 + 1) });
    const res = await call('genericGemini', { body: big });
    expect(res.status).toBe(413);
    expect(flowMock).not.toHaveBeenCalled();
  });

  it('rejects invalid JSON', async () => {
    const res = await call('genericGemini', { body: '{not json' });
    expect(res.status).toBe(400);
  });

  it('maps schema validation errors to 400', async () => {
    flowMock.mockRejectedValue(Object.assign(new Error('bad input'), { status: 'INVALID_ARGUMENT' }));
    const res = await call('genericGemini');
    expect(res.status).toBe(400);
  });

  it('does not leak stack traces on errors', async () => {
    flowMock.mockRejectedValue(new Error('Quota exceeded'));
    const res = await call('genericGemini');
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.error).toBe('Quota exceeded');
    expect(body.stack).toBeUndefined();
  });

  it('rate-limits image generation per user', async () => {
    flowMock.mockResolvedValue(['data:image/png;base64,AAAA']);
    for (let i = 0; i < 10; i++) {
      expect((await call('generateCharacterImage')).status).toBe(200);
    }
    const blocked = await call('generateCharacterImage');
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
  });
});
