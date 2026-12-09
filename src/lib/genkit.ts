import { genkit } from 'genkit';
import { googleAI } from '@genkit-ai/google-genai';


/**
 * GEMINI MODEL CONSTANTS (2026 Suite)
 */
export const gemini31Pro = 'googleai/gemini-3.1-pro-preview';
export const gemini31FlashLite = 'googleai/gemini-3.1-flash-lite-preview';
export const gemini3Flash = 'googleai/gemini-3-flash-preview';
export const gemini25Flash = 'googleai/gemini-2.5-flash';
export const gemini25FlashLite = 'googleai/gemini-2.5-flash-lite';

/**
 * NANO BANANA IMAGE GENERATION MODELS
 * Source: https://ai.google.dev/gemini-api/docs/image-generation
 *
 * - geminiImageGen       → Nano Banana   : gemini-2.5-flash-image (speed & efficiency)
 * - geminiImageGen2      → Nano Banana 2 : gemini-3.1-flash-image-preview (high-volume)
 * - geminiImageGenPro    → Nano Banana Pro: gemini-3-pro-image-preview (pro / high-fidelity)
 */
/** Nano Banana — fast, efficient image generation */
export const geminiImageGen = 'googleai/gemini-2.5-flash-image';
/** Nano Banana 2 — high-efficiency, high-volume image generation */
export const geminiImageGen2 = 'googleai/gemini-3.1-flash-image-preview';
/** Nano Banana Pro — professional asset production with advanced reasoning */
export const geminiImageGenPro = 'googleai/gemini-3-pro-image-preview';

/**
 * Text models a client may explicitly request through genericGeminiFlow.
 * Anything else is rejected, so a caller cannot pick an arbitrary (or more
 * expensive) model.
 */
export const ALLOWED_TEXT_MODELS = [
  gemini31Pro,
  gemini31FlashLite,
  gemini3Flash,
  gemini25Flash,
  gemini25FlashLite,
] as const;

/**
 * The Gemini key is read on the server only. GEMINI_API_KEY is the expected
 * name; NEXT_PUBLIC_GEMINI_API_KEY is still accepted so an existing Vercel
 * setup keeps working, but it should be renamed: variables starting with
 * NEXT_PUBLIC_ are meant for the browser.
 */
function resolveGeminiApiKey(): string | undefined {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  if (process.env.GOOGLE_GENAI_API_KEY) return process.env.GOOGLE_GENAI_API_KEY;
  if (process.env.NEXT_PUBLIC_GEMINI_API_KEY) {
    console.warn(
      '[Genkit] Using NEXT_PUBLIC_GEMINI_API_KEY. Rename it to GEMINI_API_KEY in your Vercel project settings.',
    );
    return process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  }
  return undefined;
}

/**
 * GENKIT CONFIGURATION
 * Initializing Genkit with the Google AI plugin.
 */
export const ai = genkit({
  plugins: [
    googleAI({
      apiKey: resolveGeminiApiKey(),
    }),
  ],
  model: gemini31FlashLite, // Default model for the suite
});

