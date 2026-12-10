import 'server-only';
import { GenkitError, type z } from 'genkit';
import { ai, pick, type ModelTier, type ThinkingLevel } from '@/lib/genkit';

/** Structured generation: constrained JSON output validated by Genkit. */
export async function generateObject<S extends z.ZodTypeAny>(options: {
  tier: ModelTier;
  level: ThinkingLevel;
  system: string;
  prompt: string;
  schema: S;
  abortSignal?: AbortSignal;
}): Promise<z.infer<S>> {
  const { output } = await ai.generate({
    ...pick(options.tier, options.level),
    system: options.system,
    prompt: options.prompt,
    output: { schema: options.schema },
    abortSignal: options.abortSignal,
  });
  if (output == null) throw new GenkitError({ status: 'INVALID_ARGUMENT', message: 'EMPTY_OUTPUT' });
  return output;
}

/** Plain text generation. An empty answer counts as bad output. */
export async function generateText(options: {
  tier: ModelTier;
  level: ThinkingLevel;
  system: string;
  prompt: string;
  abortSignal?: AbortSignal;
}): Promise<string> {
  const { text } = await ai.generate({
    ...pick(options.tier, options.level),
    system: options.system,
    prompt: options.prompt,
    abortSignal: options.abortSignal,
  });
  if (!text.trim()) throw new GenkitError({ status: 'INVALID_ARGUMENT', message: 'EMPTY_OUTPUT' });
  return text.trim();
}
