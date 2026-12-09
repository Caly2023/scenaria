import { describe, it, expect, vi } from 'vitest';

// Inputs are validated before any model call. The network is disabled so a
// test can never pass because of an error coming back from Gemini itself.
process.env.GEMINI_API_KEY ??= 'test-key-not-used';
vi.stubGlobal('fetch', async () => {
  throw new Error('network disabled in tests');
});
const { flows } = await import('../ai/flows');

async function statusOf(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return 'resolved';
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('network disabled')) return 'reached the network';
    return (error as { status?: unknown }).status;
  }
}

describe('Genkit flow input validation', () => {
  it('rejects a model outside the allowlist', async () => {
    const status = await statusOf(flows.genericGemini({ prompt: 'hi', model: 'googleai/some-expensive-model' } as never));
    expect(status).toBe('INVALID_ARGUMENT');
  });

  it('rejects a reference image hosted anywhere but Cloudinary', async () => {
    const lookalike = await statusOf(
      flows.generateCharacterImage({ prompt: 'hi', referenceImageUrl: 'https://res.cloudinary.com.evil.com/a.png' }),
    );
    expect(lookalike).toBe('INVALID_ARGUMENT');

    const status = await statusOf(
      flows.generateCharacterImage({ prompt: 'hi', referenceImageUrl: 'http://169.254.169.254/latest/meta-data' }),
    );
    expect(status).toBe('INVALID_ARGUMENT');
  });

  it('rejects chat messages carrying media from an arbitrary host', async () => {
    const status = await statusOf(
      flows.discoveryChat({
        context: 'idea',
        messages: [{ role: 'user', content: [{ media: { url: 'https://example.com/x.png' } }] }],
      }),
    );
    expect(status).toBe('INVALID_ARGUMENT');
  });

  it('rejects Cloudinary images from another account when the cloud name is set', async () => {
    process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME = 'scenaria-demo';
    try {
      const status = await statusOf(
        flows.generateCharacterImage({ prompt: 'hi', referenceImageUrl: 'https://res.cloudinary.com/someone-else/a.png' }),
      );
      expect(status).toBe('INVALID_ARGUMENT');
    } finally {
      delete process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
    }
  });

  it('lets an allowed input through to the model', async () => {
    const status = await statusOf(
      flows.generateCharacterImage({ prompt: 'hi', referenceImageUrl: 'data:image/png;base64,iVBORw0KGgo=' }),
    );
    expect(status).not.toBe('INVALID_ARGUMENT');
  });
});
