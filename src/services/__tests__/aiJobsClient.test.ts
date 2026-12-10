import { describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/firebase', () => ({ auth: { currentUser: null }, db: {} }));
const { parseJob, watchJob, readJob } = await import('../ai/jobs');

describe('saved AI answers (browser)', () => {
  it('reads a finished answer, or an error code', () => {
    expect(parseJob({ status: 'done', output: '{"text":"ok","questions":[]}' })).toEqual({ status: 'done', output: { text: 'ok', questions: [] } });
    expect(parseJob({ status: 'error', code: 'AI_QUOTA' })).toEqual({ status: 'error', code: 'AI_QUOTA' });
    expect(parseJob({ status: 'error', code: 'WHATEVER' })).toEqual({ status: 'error', code: 'AI_ERROR' });
  });

  it('ignores anything that is not a finished answer', () => {
    expect(parseJob(undefined)).toBeNull();
    expect(parseJob({ status: 'running' })).toBeNull();
    expect(parseJob({ status: 'done', output: '{broken' })).toBeNull();
    expect(parseJob({ status: 'done' })).toBeNull();
  });

  it('does nothing when signed out', async () => {
    await expect(watchJob('job').result).resolves.toBeNull();
    await expect(readJob('job')).resolves.toBeNull();
  });
});
