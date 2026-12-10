import 'server-only';
import { genkit, type StatusName } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';
import { fallback, retry } from '@genkit-ai/middleware';

/**
 * The only place model ids and the retry/fallback policy live (server only).
 *
 * API key: the plugin reads GEMINI_API_KEY, GOOGLE_API_KEY or GOOGLE_GENAI_API_KEY itself.
 * NEXT_PUBLIC_GEMINI_API_KEY is still accepted as a temporary fallback until the Vercel
 * project renames it: a NEXT_PUBLIC_ secret is one client import away from the browser bundle.
 * Without any key, importing this module (and `next build`) still works; calls fail with
 * FAILED_PRECONDITION, which the route reports as AI_ERROR.
 */
function legacyApiKey(): string | undefined {
  const hasStandardKey = ['GEMINI_API_KEY', 'GOOGLE_API_KEY', 'GOOGLE_GENAI_API_KEY'].some((name) => !!process.env[name]);
  const legacy = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (hasStandardKey || !legacy) return undefined;
  console.warn('[genkit] Using NEXT_PUBLIC_GEMINI_API_KEY. Rename it to GEMINI_API_KEY in the Vercel project settings.');
  return legacy;
}

const legacyKey = legacyApiKey();

export const ai = genkit({ plugins: [googleAI(legacyKey ? { apiKey: legacyKey } : undefined)] });

/**
 * Gemini API free tier (December 2026). Free-tier quotas are per model, so a chain of distinct
 * models adds up their daily capacity. GEMINI_PRIMARY_MODEL swaps the primary without a deploy;
 * gemini-4-hydrogen is not in the plugin's known list yet and resolves dynamically (Interactions API).
 */
export const PRIMARY_MODEL = process.env.GEMINI_PRIMARY_MODEL?.trim() || 'gemini-4-hydrogen';

const unique = (ids: string[]): readonly string[] => [...new Set(ids)];

export const MODEL_CHAINS = {
  /** Frequent, short or cheap calls (insights, rewrites). */
  fast: unique(['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', PRIMARY_MODEL]),
  /** Long-form and structured generation. */
  creative: unique([PRIMARY_MODEL, 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite']),
  /** Tool calling and the discovery chat. */
  agent: unique([PRIMARY_MODEL, 'gemini-3.8-flash', 'gemini-3.6-flash']),
} as const;

export type ModelTier = keyof typeof MODEL_CHAINS;

/** Levels every chain member accepts (no MINIMAL on Gemini 4, no XHIGH in the plugin types). */
export type ThinkingLevel = 'LOW' | 'MEDIUM' | 'HIGH';

/** Paid only: never called unless GEMINI_IMAGE_GENERATION=enabled. */
export const IMAGE_MODELS = ['gemini-nano-banana-2.1', 'gemini-3.1-flash-lite-image'] as const;

/** Read at call time so tests (and a redeploy-free env change) can toggle it. */
export function isImageGenerationEnabled(): boolean {
  return process.env.GEMINI_IMAGE_GENERATION === 'enabled';
}

/** Transient server errors: the whole chain is replayed once. 429 is never retried. */
const RETRY_STATUSES: StatusName[] = ['UNAVAILABLE', 'INTERNAL', 'DEADLINE_EXCEEDED'];

/**
 * Errors that move on to the next model. UNKNOWN is included because the plugin maps a
 * generateContent 403/404 (retired or forbidden model) to UNKNOWN; PERMISSION_DENIED because
 * the Interactions API answers 403 for a model the key may not use.
 */
const FALLBACK_STATUSES: StatusName[] = [
  'RESOURCE_EXHAUSTED',
  'UNAVAILABLE',
  'DEADLINE_EXCEEDED',
  'INTERNAL',
  'NOT_FOUND',
  'PERMISSION_DENIED',
  'UNKNOWN',
];

function chain(models: readonly string[], config: Record<string, unknown>, options: { retries: boolean }) {
  const [primary, ...rest] = models;
  return {
    model: googleAI.model(primary, config),
    use: [
      // The middleware package's declarations resolve to `any` under this tsconfig; the calls are typed by its docs.
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      ...(options.retries ? [retry({ maxRetries: 1, statuses: RETRY_STATUSES, initialDelayMs: 1500 })] : []),
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      ...(rest.length > 0
        ? [fallback({ models: rest.map((name) => googleAI.model(name, config)), statuses: FALLBACK_STATUSES })]
        : []),
    ],
  };
}

/**
 * Model and middleware for one text call: fall back to the next free model on quota, unavailable
 * or not-found errors; replay the chain once on transient server errors only. Every member gets
 * the same explicit config, so no model inherits a setting it does not accept.
 * Worst case: 2 × chain length calls (at most 8).
 */
export function pick(tier: ModelTier, thinkingLevel: ThinkingLevel, options: { includeThoughts?: boolean } = {}) {
  const thinkingConfig = options.includeThoughts ? { thinkingLevel, includeThoughts: true } : { thinkingLevel };
  return chain(MODEL_CHAINS[tier], { thinkingConfig }, { retries: true });
}

export type ImageAspectRatio = '3:4' | '16:9' | '1:1';

/** Image models (paid): one attempt per model, no retry, no sleep. */
export function pickImage(aspectRatio: ImageAspectRatio) {
  return chain(IMAGE_MODELS, { imageConfig: { aspectRatio } }, { retries: false });
}
