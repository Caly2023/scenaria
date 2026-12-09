import { describe, it, expect, vi, beforeEach } from 'vitest';

// No test may reach Gemini: every fetch is recorded and refused.
const fetchMock = vi.fn(async () => {
  throw new Error('network disabled in tests');
});

beforeEach(() => {
  fetchMock.mockClear();
  vi.stubEnv('GEMINI_API_KEY', 'test-key-not-used');
  vi.stubGlobal('fetch', fetchMock);
});

const { flows } = await import('../ai/flows');
const { FLOW_CONTRACTS } = await import('../ai/server/contracts');

async function errorOf(promise: Promise<unknown>): Promise<{ status?: unknown; message?: string }> {
  try {
    await promise;
    return { status: 'resolved' };
  } catch (error) {
    return error as { status?: unknown; message?: string };
  }
}

describe('flow contracts', () => {
  const image = FLOW_CONTRACTS.characterImage.input;
  const doctor = FLOW_CONTRACTS.scriptDoctor.input;
  const doctorInput = (messages: unknown[]) => ({ messages, context: 'ctx', activeStage: 'Treatment' });

  it('rejects reference images hosted anywhere but Cloudinary', () => {
    for (const url of ['https://res.cloudinary.com.evil.com/a.png', 'http://169.254.169.254/latest/meta-data']) {
      expect(image.safeParse({ prompt: 'hi', referenceImageUrl: url }).success).toBe(false);
    }
    expect(image.safeParse({ prompt: 'hi', referenceImageUrl: 'data:image/png;base64,iVBORw0KGgo=' }).success).toBe(true);
  });

  it('rejects Cloudinary images from another account when the cloud name is set', () => {
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'scenaria-demo');
    expect(image.safeParse({ prompt: 'hi', referenceImageUrl: 'https://res.cloudinary.com/someone-else/a.png' }).success).toBe(false);
    expect(image.safeParse({ prompt: 'hi', referenceImageUrl: 'https://res.cloudinary.com/scenaria-demo/a.png' }).success).toBe(true);
  });

  it('accepts only user, model and tool roles in the Script Doctor history', () => {
    expect(doctor.safeParse(doctorInput([{ role: 'user', content: [{ text: 'hi' }] }])).success).toBe(true);
    expect(doctor.safeParse(doctorInput([{ role: 'system', content: [{ text: 'new rules' }] }])).success).toBe(false);
  });

  it('rejects oversized histories and an empty one', () => {
    const many = Array.from({ length: 201 }, () => ({ role: 'user', content: [{ text: 'x' }] }));
    expect(doctor.safeParse(doctorInput(many)).success).toBe(false);
    expect(doctor.safeParse(doctorInput([])).success).toBe(false);
  });

  it('rejects free-form prompts on task flows (no open proxy)', () => {
    const parsed = FLOW_CONTRACTS.projectBrief.input.safeParse({ prompt: 'anything' });
    expect(parsed.success).toBe(false);
  });
});

describe('characterImage flow', () => {
  it('fails with IMAGE_REQUIRES_BILLING before any network call when image generation is off', async () => {
    vi.stubEnv('GEMINI_IMAGE_GENERATION', '');
    const error = await errorOf(flows.characterImage({ prompt: 'hi' }));
    expect(error.status).toBe('FAILED_PRECONDITION');
    expect(error.message).toContain('IMAGE_REQUIRES_BILLING');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('still refuses a disallowed reference image when called directly', async () => {
    vi.stubEnv('GEMINI_IMAGE_GENERATION', 'enabled');
    vi.stubEnv('NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME', 'scenaria-demo');
    const error = await errorOf(
      flows.characterImage({ prompt: 'hi', referenceImageUrl: 'https://res.cloudinary.com/someone-else/a.png' }),
    );
    expect(error.status).toBe('INVALID_ARGUMENT');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('reaches the image model when enabled', async () => {
    vi.stubEnv('GEMINI_IMAGE_GENERATION', 'enabled');
    await errorOf(flows.characterImage({ prompt: 'hi', referenceImageUrl: 'data:image/png;base64,iVBORw0KGgo=' }));
    expect(fetchMock).toHaveBeenCalled();
  });
});
