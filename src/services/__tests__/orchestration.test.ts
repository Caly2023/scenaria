import { describe, it, expect, vi, beforeEach } from 'vitest';
import { interpretIntent } from '../orchestration';
import { stageRegistry } from '../../config/stageRegistry';

vi.mock('../../config/stageRegistry', () => ({
  stageRegistry: {
    getAll: vi.fn(),
    get: vi.fn(),
  }
}));

describe('orchestratorService - interpretIntent', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('correctly defaults action to evaluate', () => {
    const decision = interpretIntent('Tell me about my project', 'Project Brief');
    expect(decision.action).toBe('evaluate');
  });

  it('correctly maps generation keywords to generate action', () => {
    const decision = interpretIntent('Generate a new logline', 'Project Brief');
    expect(decision.action).toBe('generate');
  });

  it('correctly maps update keywords to update action', () => {
    const decision = interpretIntent('Rewrite the first beat', 'Sequencer');
    expect(decision.action).toBe('update');
  });

  it('never changes the target stage when the text names another stage', () => {
    (stageRegistry.getAll as unknown as { mockReturnValue: (arr: unknown[]) => void }).mockReturnValue([
      { id: 'Script', name: 'Script' }
    ]);
    const decision = interpretIntent('Rewrite the Script', 'Project Brief');
    expect(decision.targetStage).toBe('Project Brief');
  });
});
