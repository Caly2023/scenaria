import 'server-only';
import { GenkitError, UserFacingError, type Part } from 'genkit';
import { ai, isImageGenerationEnabled, pickImage } from '@/lib/genkit';
import { assertAllowedMediaUrls } from '@/lib/server/requestGuards';
import { FLOW_CONTRACTS } from '../server/contracts';

export const IMAGE_REQUIRES_BILLING = 'IMAGE_REQUIRES_BILLING';

function contentTypeOf(url: string): string | undefined {
  return /^data:(image\/[a-z0-9.+-]+);base64,/i.exec(url)?.[1]?.toLowerCase();
}

function messagesOf(error: unknown): string {
  const parts: string[] = [];
  for (let e: unknown = error, depth = 0; e && depth < 5; e = (e as { cause?: unknown }).cause, depth++) {
    if (e instanceof Error) parts.push(e.message);
  }
  return parts.join('\n');
}

/**
 * Character and location images. Image models are paid only: unless the server
 * sets GEMINI_IMAGE_GENERATION=enabled, this fails before any model call.
 */
export const characterImage = ai.defineFlow(
  { name: 'characterImage', inputSchema: FLOW_CONTRACTS.characterImage.input, outputSchema: FLOW_CONTRACTS.characterImage.output },
  async ({ prompt, referenceImageUrl, kind }, { abortSignal }) => {
    if (!isImageGenerationEnabled()) throw new UserFacingError('FAILED_PRECONDITION', IMAGE_REQUIRES_BILLING);
    assertAllowedMediaUrls([referenceImageUrl]);

    const content: Part[] = [{ text: `Generate a high quality cinematic image: ${prompt}` }];
    if (referenceImageUrl) {
      const contentType = contentTypeOf(referenceImageUrl);
      content.push({ media: { url: referenceImageUrl, ...(contentType ? { contentType } : {}) } });
    }

    try {
      const response = await ai.generate({
        ...pickImage(kind === 'location' ? '16:9' : '3:4'),
        messages: [{ role: 'user', content }],
        abortSignal,
      });
      const images = (response.message?.content ?? []).flatMap((p) => (p.media?.url ? [p.media.url] : []));
      if (images.length === 0) throw new GenkitError({ status: 'INVALID_ARGUMENT', message: 'NO_IMAGE' });
      return images;
    } catch (error) {
      // A free key gets "limit: 0" quota errors on image models (heuristic).
      const status = (error as { status?: string }).status;
      if (status === 'RESOURCE_EXHAUSTED' && /limit:\s*0\b/.test(messagesOf(error))) {
        throw new UserFacingError('FAILED_PRECONDITION', IMAGE_REQUIRES_BILLING);
      }
      throw error;
    }
  },
);
