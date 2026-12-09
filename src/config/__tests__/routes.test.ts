import { describe, expect, it } from 'vitest';
import { buildRoute, parseRoute } from '../routes';

describe('parseRoute', () => {
  it('reads a project and stage', () => {
    expect(parseRoute('#/project/abc123/stage/Story%20Bible')).toEqual({ projectId: 'abc123', stage: 'Story Bible' });
  });

  it('round-trips buildRoute', () => {
    expect(parseRoute(buildRoute('p1', 'Technical Breakdown'))).toEqual({ projectId: 'p1', stage: 'Technical Breakdown' });
  });

  it('gives no stage when the hash names none, so the saved or default stage is used', () => {
    expect(parseRoute('#/project/abc123')).toEqual({ projectId: 'abc123', stage: null });
    expect(parseRoute('#/project/abc123/')).toEqual({ projectId: 'abc123', stage: null });
  });

  it('rejects unknown stages without fuzzy matching', () => {
    expect(parseRoute('#/project/abc/stage/Bible')).toEqual({ projectId: 'abc', stage: null });
    expect(parseRoute('#/project/abc/stage/story%20bible')).toEqual({ projectId: 'abc', stage: null });
  });

  it('never throws on a malformed escape', () => {
    expect(() => parseRoute('#/project/abc/stage/%E0%A4%A')).not.toThrow();
    expect(parseRoute('#/project/abc/stage/%E0%A4%A')).toEqual({ projectId: 'abc', stage: null });
    expect(parseRoute('#/project/%E0%A4%A/stage/Treatment')).toEqual({ projectId: null, stage: null });
  });

  it('treats anything else as the home route', () => {
    for (const hash of ['', '#', '#/', '#/projects', '#/project/', 'garbage']) {
      expect(parseRoute(hash)).toEqual({ projectId: null, stage: null });
    }
  });
});
