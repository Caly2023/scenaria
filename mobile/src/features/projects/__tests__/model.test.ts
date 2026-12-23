import { describe, it, expect } from '@jest/globals';
import { toPrimitive, toProject } from '../model';

describe('project documents', () => {
  it('reads what the website writes', () => {
    const project = toProject('p1', {
      metadata: { title: 'Le Phare', logline: 'Une gardienne revient.', genre: 'Drame', format: 'Court métrage' },
      activeStage: 'Treatment',
      validatedStages: ['Project Brief', 'Story Bible', 'Nope'],
      ownerId: 'u1',
      updatedAt: { toMillis: () => 42 },
    });
    expect(project).toEqual({
      id: 'p1',
      title: 'Le Phare',
      logline: 'Une gardienne revient.',
      genre: 'Drame',
      format: 'Court métrage',
      activeStage: 'Treatment',
      validatedStages: ['Project Brief', 'Story Bible'],
      ownerId: 'u1',
      updatedAt: 42,
    });
  });

  it('survives old or partial documents', () => {
    expect(toProject('p2', undefined)).toMatchObject({ title: '', activeStage: 'Project Brief', validatedStages: [], updatedAt: 0 });
    expect(toProject('p3', { activeStage: 'Unknown', updatedAt: 7 })).toMatchObject({ activeStage: 'Project Brief', updatedAt: 7 });
  });

  it('reads stage blocks, whatever their age', () => {
    expect(toPrimitive('b1', { title: 'Léa', content: 'Gardienne', primitiveType: 'character', order: 2 })).toEqual({
      id: 'b1',
      title: 'Léa',
      content: 'Gardienne',
      primitiveType: 'character',
      order: 2,
    });
    expect(toPrimitive('b2', { title: 3 })).toEqual({ id: 'b2', title: '', content: '', primitiveType: '', order: 0 });
  });
});
