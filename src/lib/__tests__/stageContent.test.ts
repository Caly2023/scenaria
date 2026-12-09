import { describe, expect, it } from 'vitest';
import { buildStageContentsMap, fromDoc, stageContentFromDocs } from '../stageContent';
import { mapPrimitiveToDb } from '../../utils/primitiveUtils';
import type { PrimitiveDoc } from '../../types';

describe('fromDoc', () => {
  it('keeps the stored order of Story Bible items, so the first one (order 0) is not hidden', () => {
    const docs: PrimitiveDoc[] = [
      { id: 'b', name: 'Moussa', description: 'Le frère', primitiveType: 'character', order: 1 },
      { id: 'a', name: 'Awa', description: "L'héroïne", primitiveType: 'character', order: 0 },
    ];
    const bible = stageContentFromDocs('Story Bible', docs);
    expect(bible.map((p) => [p.id, p.order, p.title])).toEqual([
      ['a', 0, 'Awa'],
      ['b', 1, 'Moussa'],
    ]);
  });

  it('reads AI-generated bible documents (name/description only)', () => {
    const p = fromDoc({ id: 'c1', name: 'Awa', description: 'Pêcheuse', role: 'protagonist', tier: 1, order: 2 }, 'Story Bible');
    expect(p).toMatchObject({ id: 'c1', title: 'Awa', content: 'Pêcheuse', primitiveType: 'character', order: 2 });
    expect(p.metadata).toMatchObject({ role: 'protagonist', tier: 1 });
  });

  it('shows a renamed bible item with its new name (the write mirrors title into name)', () => {
    const stored: PrimitiveDoc = { id: 'c1', name: 'Awa', description: 'x', title: 'Awa', primitiveType: 'character', order: 0 };
    const update = mapPrimitiveToDb('Story Bible', { title: 'Awa Diop' });
    expect(update).toMatchObject({ title: 'Awa Diop', name: 'Awa Diop' });
    expect(fromDoc({ ...stored, ...update } as PrimitiveDoc, 'Story Bible').title).toBe('Awa Diop');
  });

  it('reads user-added items without a primitiveType and shows deep-developed text', () => {
    const added = mapPrimitiveToDb('Story Bible', { title: 'Nouveau personnage', content: '', order: 3 });
    const developed = mapPrimitiveToDb('Story Bible', { content: '## Now-Story' });
    const p = fromDoc({ id: 'u1', ...added, ...developed } as PrimitiveDoc, 'Story Bible');
    expect(p.primitiveType).toBe('character');
    expect(p.content).toBe('## Now-Story');
  });

  it('keeps nested images and root-level shot fields in metadata', () => {
    const shot = fromDoc(
      {
        id: 's1',
        title: 'Plan 1',
        content: 'Ouverture',
        order: 1,
        primitiveType: 'shot',
        shotType: 'Wide',
        lens: '35mm',
        visualPrompt: 'dawn over the harbour',
        agentGenerated: true,
        metadata: { images: ['https://img/1.png'], lens: 'old' },
      },
      'Technical Breakdown',
    );
    expect(shot.metadata).toMatchObject({ shotType: 'Wide', lens: '35mm', images: ['https://img/1.png'] });
    expect(shot.visualPrompt).toBe('dawn over the harbour');
    expect(shot.agentGenerated).toBe(true);
  });

  it('puts documents without an order last, in their stored order', () => {
    const list = stageContentFromDocs('Sequencer', [
      { id: 'x', title: 'Sans ordre' },
      { id: 'b', title: 'B', order: 2 },
      { id: 'a', title: 'A', order: 1 },
    ]);
    expect(list.map((p) => p.id)).toEqual(['a', 'b', 'x']);
  });

  it('builds an entry for every stage, empty when its collection is missing', () => {
    const map = buildStageContentsMap({ brief_primitives: [{ id: 'l', title: 'Logline', content: 'x', order: 1, primitiveType: 'logline' }] });
    expect(Object.keys(map)).toHaveLength(6);
    expect(map['Project Brief'].map((p) => p.id)).toEqual(['l']);
    expect(map['Story Bible']).toEqual([]);
  });
});
