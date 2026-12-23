import { describe, expect, it } from 'vitest';
import { buildNewProject, TITLE_MAX } from '../newProject';

describe('buildNewProject (web and mobile)', () => {
  const extracted = {
    metadata: { title: '  Le Phare ', format: 'Court métrage', genre: 'Drame', tone: 'Sombre', languages: ['fr', 3 as unknown as string], targetDuration: '15 min' },
    logline: 'L',
    synopsis: 'S',
    productionNotes: '',
  };

  it('creates a project the Firestore rules accept: owner, sole collaborator, short title', () => {
    const { projectData } = buildNewProject('uid-1', extracted, { untitled: 'Sans titre', now: 1 });
    expect(projectData.ownerId).toBe('uid-1');
    expect(projectData.collaborators).toEqual(['uid-1']);
    expect(projectData.metadata).toMatchObject({ title: 'Le Phare', format: 'Court métrage', languages: ['fr'] });
    expect(projectData.stageAnalyses['Project Brief'].updatedAt).toBe(1);
    expect(buildNewProject('u', { metadata: { title: 'x'.repeat(500) } }, { untitled: 'T' }).projectData.metadata.title).toHaveLength(TITLE_MAX);
  });

  it('falls back to the untitled label and the chosen format', () => {
    const { projectData } = buildNewProject('u', undefined, { untitled: 'Sans titre', format: 'Feature' });
    expect(projectData.metadata).toMatchObject({ title: 'Sans titre', format: 'Feature' });
  });

  it('keeps only the brief primitives that have content, in order', () => {
    const { primitives } = buildNewProject('u', extracted, { untitled: 'T' });
    expect(primitives.map((p) => [p.primitiveType, p.order, p.subcollection])).toEqual([
      ['logline', 1, 'brief_primitives'],
      ['synopsis', 2, 'brief_primitives'],
    ]);
  });
});
