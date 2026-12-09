import 'server-only';
/**
 * Limits applied to requests sent to the Genkit API route.
 */

/**
 * Largest request body accepted, in bytes. Project context for the biggest
 * stages fits well under this; anything larger is almost certainly abuse and
 * would also be expensive to send to Gemini. (Vercel rejects bodies over
 * 4.5 MB anyway.)
 */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;

/**
 * Media URLs that the server may hand to Gemini: inline images and the app's
 * own Cloudinary assets only. (Genkit passes https URLs to Gemini, which
 * fetches them; the allowlist keeps flows from being pointed at arbitrary
 * hosts or at another Cloudinary account.)
 */
export function isAllowedMediaUrl(
  url: string,
  cloudinaryCloudName: string | undefined = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
): boolean {
  if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) return true;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'res.cloudinary.com') return false;
  if (parsed.username || parsed.password || parsed.port) return false;
  if (!cloudinaryCloudName) return true;
  return parsed.pathname.startsWith(`/${cloudinaryCloudName}/`);
}

/**
 * Same rule as isAllowedMediaUrl, as a regular expression. Genkit validates
 * flow input with JSON Schema, which keeps regex patterns but drops zod
 * refinements, so the schema uses this pattern and flows also call
 * assertAllowedMediaUrls() explicitly.
 */
export const ALLOWED_MEDIA_URL_PATTERN =
  /^(data:image\/(png|jpe?g|webp|gif);base64,|https:\/\/res\.cloudinary\.com\/)/i;

export class DisallowedMediaError extends Error {
  readonly status = 'INVALID_ARGUMENT';
  constructor() {
    super('Media URL not allowed');
    this.name = 'DisallowedMediaError';
  }
}

/** Throws DisallowedMediaError if any URL is not an allowed media URL. */
export function assertAllowedMediaUrls(urls: Iterable<string | undefined>): void {
  for (const url of urls) {
    if (url !== undefined && !isAllowedMediaUrl(url)) throw new DisallowedMediaError();
  }
}

/** Collects every media URL found in a list of chat messages. */
export function mediaUrlsIn(messages: { content: { media?: { url: string } }[] }[]): string[] {
  return messages.flatMap((m) => m.content.map((part) => part.media?.url).filter((u): u is string => !!u));
}
