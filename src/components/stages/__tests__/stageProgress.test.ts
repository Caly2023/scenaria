import { describe, expect, it } from 'vitest';
import { isStageReady, isStageUnlocked } from '../stageProgress';
import type { WorkflowStage } from '@/types';

const stages: WorkflowStage[] = ['Project Brief', 'Story Bible', 'Treatment'];

describe('isStageReady', () => {
  it('is false without an analysis', () => {
    expect(isStageReady(undefined)).toBe(false);
    expect(isStageReady(null)).toBe(false);
  });

  it('prefers the explicit verdict', () => {
    expect(isStageReady({ isReady: true, issues: ['a'] })).toBe(true);
    expect(isStageReady({ isReady: false, issues: [] })).toBe(false);
  });

  it('falls back to "no issues left"', () => {
    expect(isStageReady({ issues: [] })).toBe(true);
    expect(isStageReady({ issues: ['Le second acte manque de tension'] })).toBe(false);
    expect(isStageReady({ evaluation: 'ok' })).toBe(false);
  });
});

describe('isStageUnlocked', () => {
  it('always opens the first stage', () => {
    expect(isStageUnlocked(null, stages, 0)).toBe(true);
  });

  it('opens a stage once the previous one is validated', () => {
    expect(isStageUnlocked({ validatedStages: [] }, stages, 1)).toBe(false);
    expect(isStageUnlocked({ validatedStages: ['Project Brief'] }, stages, 1)).toBe(true);
    expect(isStageUnlocked({ validatedStages: ['Project Brief'] }, stages, 2)).toBe(false);
  });

  it('also opens it when the previous stage was judged good', () => {
    expect(isStageUnlocked({ validatedStages: [], stageStates: { 'Story Bible': 'good' } }, stages, 2)).toBe(true);
    expect(isStageUnlocked({ validatedStages: [], stageStates: { 'Story Bible': 'excellent' } }, stages, 2)).toBe(true);
    expect(isStageUnlocked({ validatedStages: [], stageStates: { 'Story Bible': 'empty' } }, stages, 2)).toBe(false);
  });

  it('keeps out-of-range stages locked', () => {
    expect(isStageUnlocked({ validatedStages: [] }, stages, 9)).toBe(false);
  });
});
