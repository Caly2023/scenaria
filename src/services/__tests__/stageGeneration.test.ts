import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { AgentOutput, ProjectContext } from '../../types/stageContract';

// Firestore writes go through RTK endpoints: record them instead.
const writes: { endpoint: string; args: Record<string, unknown> }[] = [];
vi.mock('../../store', () => ({
  store: {
    dispatch: (action: { endpoint: string; args: Record<string, unknown> }) => {
      writes.push(action);
      return { unwrap: async () => (action.endpoint === 'addSubcollectionDoc' ? `doc-${writes.length}` : null) };
    },
  },
}));
vi.mock('../firebaseService', () => ({
  firebaseService: {
    endpoints: new Proxy({}, { get: (_t, endpoint: string) => ({ initiate: (args: Record<string, unknown>) => ({ endpoint, args }) }) }),
  },
}));
vi.mock('../telemetryService', () => ({ telemetryService: { setStatus: vi.fn(), invalidateStage: vi.fn() } }));

const generate = vi.fn<(context: ProjectContext) => Promise<AgentOutput>>();
const evaluate = vi.fn();
vi.mock('../../agents/agentRegistry', () => ({
  agentRegistry: { get: async () => ({ stageId: 'Treatment', generate, evaluate, updatePrimitive: vi.fn(), computeState: vi.fn() }) },
}));

const { persistAgentOutput, generateStage, runAgentAction } = await import('../orchestration');

const analysis = { evaluation: 'ok', issues: [], recommendations: [], updatedAt: 1 };
const primitive = (id: string) => ({ id, title: id, content: 'texte', primitiveType: 'treatment_section', order: 1 });
const context = { projectId: 'p1' } as ProjectContext;

beforeEach(() => {
  writes.length = 0;
  generate.mockReset();
  evaluate.mockReset();
});

describe('persistAgentOutput', () => {
  it('with analysisOnly writes the analysis and the state, never a primitive', async () => {
    const result = await persistAgentOutput('p1', 'Treatment', { analysis, state: 'good', content: [primitive('a')] }, { analysisOnly: true });
    expect(result.success).toBe(true);
    expect(writes.map((w) => w.endpoint)).toEqual(['updateProjectField', 'updateProjectField']);
  });

  it('with replaceAll clears the stage only when there is new content', async () => {
    await persistAgentOutput('p1', 'Treatment', { analysis, state: 'empty', content: [] }, { replaceAll: true });
    expect(writes.some((w) => w.endpoint === 'clearSubcollection')).toBe(false);
  });
});

describe('runAgentAction', () => {
  it('evaluate returns no content, so persisting it cannot overwrite primitives', async () => {
    evaluate.mockResolvedValue({ analysis, state: 'good' });
    const output = await runAgentAction({ action: 'evaluate', stage: 'Treatment' }, context, [primitive('a')]);
    expect(output.content).toEqual([]);
  });

  it('update without a primitive id is refused instead of regenerating the stage', async () => {
    await expect(runAgentAction({ action: 'update', stage: 'Treatment', instruction: 'x' }, context, [])).rejects.toThrow();
    expect(generate).not.toHaveBeenCalled();
  });
});

describe('generateStage', () => {
  it('keeps the existing content when generation fails', async () => {
    generate.mockRejectedValue(new Error('quota'));
    await expect(generateStage({ projectId: 'p1', stage: 'Treatment', context, replace: true })).rejects.toThrow('quota');
    expect(writes).toEqual([]);
  });

  it('fails without writing when the agent produced no content', async () => {
    generate.mockResolvedValue({ analysis, state: 'empty', content: [] });
    await expect(generateStage({ projectId: 'p1', stage: 'Treatment', context, replace: true })).rejects.toThrow();
    expect(writes).toEqual([]);
  });

  it('generates first, then replaces', async () => {
    generate.mockResolvedValue({ analysis, state: 'good', content: [primitive('tmp_1')] });
    await generateStage({ projectId: 'p1', stage: 'Treatment', context, replace: true });
    const order = writes.map((w) => w.endpoint);
    expect(order.indexOf('clearSubcollection')).toBeGreaterThan(-1);
    expect(order.indexOf('clearSubcollection')).toBeLessThan(order.indexOf('addSubcollectionDoc'));
  });

  it('runs one generation per project and stage at a time', async () => {
    let release!: (o: AgentOutput) => void;
    generate.mockReturnValue(new Promise((resolve) => (release = resolve)));
    const first = generateStage({ projectId: 'p1', stage: 'Treatment', context });
    const second = generateStage({ projectId: 'p1', stage: 'Treatment', context, replace: true });
    expect(second).toBe(first);
    release({ analysis, state: 'good', content: [primitive('tmp_1')] });
    await first;
    expect(generate).toHaveBeenCalledTimes(1);
  });
});
