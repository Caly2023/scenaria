import { describe, it, expect } from '@jest/globals';
import { nextOrder, toPrimitive, toProject, toStage } from '../model';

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
    expect(toPrimitive('Sequencer', 'b1', { title: 'Le retour', content: 'Elle revient.', primitiveType: 'sequence', order: 2 })).toEqual({
      id: 'b1',
      title: 'Le retour',
      content: 'Elle revient.',
      primitiveType: 'sequence',
      order: 2,
    });
    expect(toPrimitive('Sequencer', 'b2', { title: 3, name: 'Ancien nom' })).toMatchObject({ title: 'Ancien nom', content: '', primitiveType: '' });
  });

  it('shows a character as the website last wrote it', () => {
    const lea = { title: 'Léa', content: 'Gardienne', name: 'Léa Morvan', description: 'Gardienne du phare' };
    expect(toPrimitive('Story Bible', 'c1', lea)).toMatchObject({ title: 'Léa Morvan', content: 'Gardienne du phare' });
    expect(toPrimitive('Treatment', 'c1', lea)).toMatchObject({ title: 'Léa', content: 'Gardienne' });
    expect(toPrimitive('Story Bible', 'c2', { title: 'Yann', content: 'Pêcheur' })).toMatchObject({ title: 'Yann', content: 'Pêcheur' });
  });

  it('keeps the blocks without an order, last, and leaves out the assistant’s notes', () => {
    const blocks = toStage('Treatment', [
      { id: 'old', data: { title: 'Sans ordre' } },
      { id: 'two', data: { order: 2 } },
      { id: 'note', data: { order: 0, primitiveType: 'ai_insight' } },
      { id: 'one', data: { order: 1 } },
    ]);
    expect(blocks.map((b) => b.id)).toEqual(['one', 'two', 'old']);
    expect(nextOrder(blocks)).toBe(3);
    expect(nextOrder([])).toBe(1);
  });
});
