import { describe, it, expect } from 'vitest';
import { agentRegistry } from '../agentRegistry';

describe('agentRegistry', () => {
  it('returns the agent of every stage', async () => {
    for (const stage of ['Project Brief', 'Story Bible', 'Treatment', 'Sequencer', 'Dialogue Continuity', 'Technical Breakdown']) {
      expect((await agentRegistry.get(stage))?.stageId).toBe(stage);
    }
  });

  it('returns null for unknown stages, including inherited object keys', async () => {
    expect(await agentRegistry.get('NonExistentStage')).toBeNull();
    expect(await agentRegistry.get('constructor')).toBeNull();
    expect(await agentRegistry.get('')).toBeNull();
  });

  it('returns the same instance each time', async () => {
    expect(await agentRegistry.get('Story Bible')).toBe(await agentRegistry.get('Story Bible'));
  });
});
