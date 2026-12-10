import { describe, expect, it, vi } from 'vitest';
import { jobFields, MAX_JOB_OUTPUT_BYTES, readJobId, saveJob } from '../aiJobs';

const JOB = { uid: 'user-1', token: 'id-token', jobId: '11111111-1111-4111-8111-111111111111', flow: 'discoveryChat', requestId: 'r1' };

describe('AI jobs (server)', () => {
  it('accepts only UUID job ids', () => {
    expect(readJobId('11111111-1111-4111-8111-111111111111')).toBe(JOB.jobId);
    expect(readJobId('ABCDEF01-1111-4111-8111-111111111111')).toBe('abcdef01-1111-4111-8111-111111111111');
    for (const bad of [null, '', '../../projects/x', 'a'.repeat(36)]) expect(readJobId(bad)).toBeNull();
  });

  it('stores the output as JSON text (shot lists are arrays of arrays), with an expiry', () => {
    const fields = jobFields('technicalBreakdown', { status: 'done', output: [[{ shot: 1 }]] }, 0);
    expect(fields).toMatchObject({
      flow: { stringValue: 'technicalBreakdown' },
      status: { stringValue: 'done' },
      output: { stringValue: '[[{"shot":1}]]' },
      createdAt: { timestampValue: '1970-01-01T00:00:00.000Z' },
      expiresAt: { timestampValue: '1970-01-02T00:00:00.000Z' },
    });
    expect(jobFields('x', { status: 'error', code: 'AI_QUOTA' })).toMatchObject({ code: { stringValue: 'AI_QUOTA' } });
    expect(jobFields('x', { status: 'error', code: 'AI_QUOTA' })).not.toHaveProperty('output');
  });

  it('does not keep outputs too large for a Firestore document', () => {
    expect(jobFields('x', { status: 'done', output: 'x'.repeat(MAX_JOB_OUTPUT_BYTES) })).toBeNull();
  });

  it("writes the job with the user's own token, under their uid", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response('{}', { status: 200 }));
    expect(await saveJob(JOB, { status: 'done', output: { text: 'ok' } }, fetchImpl)).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(String(url)).toMatch(/\/databases\/[^/]+\/documents\/users\/user-1\/aiJobs\/11111111-1111-4111-8111-111111111111$/);
    expect(init?.method).toBe('PATCH');
    expect(new Headers(init?.headers).get('authorization')).toBe('Bearer id-token');
    expect(JSON.parse(String(init?.body)).fields.output.stringValue).toBe('{"text":"ok"}');
  });

  it('never throws when the write fails (rules not deployed, network)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(await saveJob(JOB, { status: 'done', output: 1 }, vi.fn<typeof fetch>().mockResolvedValue(new Response('', { status: 403 })))).toBe(false);
    expect(await saveJob(JOB, { status: 'done', output: 1 }, vi.fn<typeof fetch>().mockRejectedValue(new TypeError('down')))).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
  });
});
