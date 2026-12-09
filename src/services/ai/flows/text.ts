import 'server-only';
import { z } from 'genkit';
import { ai } from '@/lib/genkit';
import { FLOW_CONTRACTS, ProjectBriefSchema, SequenceItemSchema, ShotSchema, StageInsightSchema, StoryBibleSchema, DeepCharacterSchema } from '../server/contracts';
import * as P from '../prompts/stages';
import { generateObject, generateText } from './shared';

const C = FLOW_CONTRACTS;
const SequenceList = z.object({ items: z.array(SequenceItemSchema) });

export const stageInsight = ai.defineFlow(
  { name: 'stageInsight', inputSchema: C.stageInsight.input, outputSchema: C.stageInsight.output },
  ({ stage, content, context }, { abortSignal }) =>
    generateObject({
      tier: 'fast',
      level: 'LOW',
      system: P.STAGE_INSIGHT_SYSTEM,
      prompt: P.stageInsightPrompt(stage, content, context),
      schema: StageInsightSchema,
      abortSignal,
    }),
);

export const rewriteText = ai.defineFlow(
  { name: 'rewriteText', inputSchema: C.rewriteText.input, outputSchema: C.rewriteText.output },
  (input, { abortSignal }) =>
    generateText({ tier: 'fast', level: 'LOW', system: P.REWRITE_SYSTEM, prompt: P.rewritePrompt(input), abortSignal }),
);

export const developCharacter = ai.defineFlow(
  { name: 'developCharacter', inputSchema: C.developCharacter.input, outputSchema: C.developCharacter.output },
  (input, { abortSignal }) =>
    generateObject({
      tier: 'creative',
      level: 'MEDIUM',
      system: P.DEVELOP_CHARACTER_SYSTEM,
      prompt: P.developCharacterPrompt(input),
      schema: DeepCharacterSchema,
      abortSignal,
    }),
);

export const developLocation = ai.defineFlow(
  { name: 'developLocation', inputSchema: C.developLocation.input, outputSchema: C.developLocation.output },
  (input, { abortSignal }) =>
    generateText({
      tier: 'fast',
      level: 'LOW',
      system: P.DEVELOP_LOCATION_SYSTEM,
      prompt: P.developLocationPrompt(input),
      abortSignal,
    }),
);

export const projectBrief = ai.defineFlow(
  { name: 'projectBrief', inputSchema: C.projectBrief.input, outputSchema: C.projectBrief.output },
  ({ context }, { abortSignal }) =>
    generateObject({
      tier: 'creative',
      level: 'MEDIUM',
      system: P.PROJECT_BRIEF_SYSTEM,
      prompt: P.projectBriefPrompt(context),
      schema: ProjectBriefSchema,
      abortSignal,
    }),
);

export const storyBible = ai.defineFlow(
  { name: 'storyBible', inputSchema: C.storyBible.input, outputSchema: C.storyBible.output },
  ({ context }, { abortSignal }) =>
    generateObject({
      tier: 'creative',
      level: 'MEDIUM',
      system: P.STORY_BIBLE_SYSTEM,
      prompt: P.storyBiblePrompt(context),
      schema: StoryBibleSchema,
      abortSignal,
    }),
);

export const treatment = ai.defineFlow(
  { name: 'treatment', inputSchema: C.treatment.input, outputSchema: C.treatment.output },
  async ({ context }, { abortSignal }) =>
    (
      await generateObject({
        tier: 'creative',
        level: 'MEDIUM',
        system: P.TREATMENT_SYSTEM,
        prompt: P.treatmentPrompt(context),
        schema: SequenceList,
        abortSignal,
      })
    ).items,
);

export const sequences = ai.defineFlow(
  { name: 'sequences', inputSchema: C.sequences.input, outputSchema: C.sequences.output },
  async ({ treatmentNode, context }, { abortSignal }) =>
    (
      await generateObject({
        tier: 'creative',
        level: 'MEDIUM',
        system: P.SEQUENCES_SYSTEM,
        prompt: P.sequencesPrompt(treatmentNode, context),
        schema: SequenceList,
        abortSignal,
      })
    ).items,
);

export const dialogueScenes = ai.defineFlow(
  { name: 'dialogueScenes', inputSchema: C.dialogueScenes.input, outputSchema: C.dialogueScenes.output },
  async ({ treatmentNode, sequences: seqs, context }, { abortSignal }) =>
    (
      await generateObject({
        tier: 'creative',
        level: 'MEDIUM',
        system: P.DIALOGUE_SYSTEM,
        prompt: P.dialoguePrompt(treatmentNode, seqs, context),
        schema: SequenceList,
        abortSignal,
      })
    ).items,
);

const BreakdownOutput = z.object({
  scenes: z.array(z.object({ sceneTitle: z.string(), shots: z.array(ShotSchema) })),
});

/** Several scenes per call (fewer requests against the free tier's daily quota). */
export const technicalBreakdown = ai.defineFlow(
  { name: 'technicalBreakdown', inputSchema: C.technicalBreakdown.input, outputSchema: C.technicalBreakdown.output },
  async ({ scenes, context }, { abortSignal }) => {
    const output = await generateObject({
      tier: 'creative',
      level: 'LOW',
      system: P.TECHNICAL_BREAKDOWN_SYSTEM,
      prompt: P.technicalBreakdownPrompt(scenes, context),
      schema: BreakdownOutput,
      abortSignal,
    });
    // Answers are matched to scenes by position; a missing entry yields no shots.
    return scenes.map((scene, index) =>
      (output.scenes[index]?.shots ?? []).map((shot) => ({ ...shot, sceneTitle: scene.title })),
    );
  },
);
