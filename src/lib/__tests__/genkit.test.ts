import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * pick() is pure; the second block runs real Genkit + plugin code against a stubbed fetch
 * (no network) to check the claims the model plan relies on: an id missing from the plugin's
 * known list (gemini-4-hydrogen) resolves dynamically, gets the thinking level, and the
 * fallback middleware moves along the chain on 429 without retrying it.
 */

type Ref = { name: string; config?: Record<string, unknown> };
type MiddlewareRef = { name: string; config: { models?: Ref[]; statuses?: string[]; maxRetries?: number } };

const { ai, pick, pickImage, MODEL_CHAINS, IMAGE_MODELS, PRIMARY_MODEL } = await import('../genkit');

describe('pick()', () => {
  it('uses the primary model then every other chain member in order, all with the same thinking level', () => {
    for (const tier of ['fast', 'creative', 'agent'] as const) {
      const { model, use } = pick(tier, 'MEDIUM');
      const refs = use as unknown as MiddlewareRef[];
      const fallbackRef = refs.find((m) => m.name === 'fallback');
      const chain = [model as Ref, ...(fallbackRef?.config.models ?? [])];
      expect(chain.map((m) => m.name)).toEqual(MODEL_CHAINS[tier].map((id) => `googleai/${id}`));
      for (const m of chain) expect(m.config).toEqual({ thinkingConfig: { thinkingLevel: 'MEDIUM' } });
    }
  });

  it('defaults the primary to gemini-4-hydrogen and keeps chains free of duplicates', () => {
    expect(PRIMARY_MODEL).toBe('gemini-4-hydrogen');
    expect(MODEL_CHAINS.creative[0]).toBe('gemini-4-hydrogen');
    expect(MODEL_CHAINS.agent[0]).toBe('gemini-4-hydrogen');
    for (const chain of Object.values(MODEL_CHAINS)) expect(new Set(chain).size).toBe(chain.length);
    for (const chain of Object.values(MODEL_CHAINS)) {
      for (const id of chain) expect(id).not.toMatch(/2\.5|preview|pro|image/);
    }
  });

  it('retries once on transient errors only, never on 429, and runs retry outside fallback', () => {
    const refs = pick('fast', 'LOW').use as unknown as MiddlewareRef[];
    expect(refs.map((m) => m.name)).toEqual(['retry', 'fallback']);
    expect(refs[0].config.maxRetries).toBe(1);
    expect(refs[0].config.statuses).not.toContain('RESOURCE_EXHAUSTED');
    expect(refs[1].config.statuses).toEqual(
      expect.arrayContaining(['RESOURCE_EXHAUSTED', 'NOT_FOUND', 'UNKNOWN', 'UNAVAILABLE']),
    );
  });

  it('adds includeThoughts only when asked', () => {
    const { model } = pick('agent', 'HIGH', { includeThoughts: true });
    expect((model as Ref).config).toEqual({ thinkingConfig: { thinkingLevel: 'HIGH', includeThoughts: true } });
  });

  it('builds the image chain without retries and with the aspect ratio', () => {
    const { model, use } = pickImage('16:9');
    const refs = use as unknown as MiddlewareRef[];
    expect(refs.map((m) => m.name)).toEqual(['fallback']);
    expect([model as Ref, ...(refs[0].config.models ?? [])].map((m) => m.name)).toEqual(
      IMAGE_MODELS.map((id) => `googleai/${id}`),
    );
    expect((model as Ref).config).toEqual({ imageConfig: { aspectRatio: '16:9' } });
  });
});

describe('chains against the real plugin (fetch stubbed)', () => {
  const calls: { model: string; thinkingLevel?: string }[] = [];

  function interactionOk(text: string) {
    return new Response(
      JSON.stringify({ id: 'int-1', status: 'completed', steps: [{ type: 'model_output', content: [{ type: 'text', text }] }] }),
      { status: 200, headers: { 'content-type': 'application/json' } },
    );
  }
  function quotaExceeded() {
    return new Response(JSON.stringify({ error: { code: 429, message: 'Resource exhausted', status: 'RESOURCE_EXHAUSTED' } }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });
  }

  beforeEach(() => {
    calls.length = 0;
    vi.stubEnv('GEMINI_API_KEY', 'test-key-not-used');
  });

  it('resolves gemini-4-hydrogen dynamically, sends the thinking level and falls back on 429', async () => {
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      calls.push({ model: body.model, thinkingLevel: body.generation_config?.thinking_level });
      return body.model === 'gemini-4-hydrogen' ? quotaExceeded() : interactionOk('bonjour');
    });

    const res = await ai.generate({ ...pick('creative', 'LOW'), prompt: 'Salut' });

    expect(res.text).toBe('bonjour');
    expect(calls).toEqual([
      { model: 'gemini-4-hydrogen', thinkingLevel: 'low' },
      { model: 'gemini-3.8-flash', thinkingLevel: 'low' },
    ]);
  });

  it('gives up after one call per chain member when every model is out of quota (no 429 retry)', async () => {
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      calls.push({ model: JSON.parse(String(init.body)).model });
      return quotaExceeded();
    });

    await expect(ai.generate({ ...pick('agent', 'MEDIUM'), prompt: 'Salut' })).rejects.toMatchObject({
      status: 'RESOURCE_EXHAUSTED',
    });
    expect(calls.map((c) => c.model)).toEqual([...MODEL_CHAINS.agent]);
  });
});
