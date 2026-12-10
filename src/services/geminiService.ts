import { callFlow, type CallFlowOptions } from './ai/client';
import type {
  ChatMessage,
  Complexity,
  DeepCharacter,
  FlowOutput,
  ProjectBrief,
  SequenceItem,
  Shot,
  StageInsight,
  StageName,
  StoryBible,
} from './ai/server/contracts';

/**
 * Client façade over the AI flows. Each method is one typed call to a
 * server-side flow (prompts live on the server). Every method throws `AiError`.
 */

function textField(value: object, key: string): string | undefined {
  const field = (value as Record<string, unknown>)[key];
  return typeof field === 'string' && field.trim() ? field : undefined;
}

const SHORT_CONTENT_INSIGHT: StageInsight = {
  evaluation: 'Commencez à écrire pour obtenir une analyse.',
  isReady: false,
  issues: [],
  recommendations: [],
};

export const geminiService = {
  scriptDoctorAgent(
    messages: ChatMessage[],
    context: string,
    activeStage: StageName,
    complexity: Complexity = 'moderate',
    options: CallFlowOptions = {},
  ): Promise<FlowOutput<'scriptDoctor'>> {
    return callFlow('scriptDoctor', { messages, context, activeStage, complexity }, options);
  },

  async generateStageInsight(stage: string, content: string, context: string): Promise<StageInsight> {
    if (!content || content.trim().length < 5) return SHORT_CONTENT_INSIGHT;
    return callFlow('stageInsight', { stage: stage as StageName, content, context });
  },

  refineStageContent(stage: string, content: string, instruction: string, context: string): Promise<string> {
    return callFlow('rewriteText', { stage: stage as StageName, content, instruction, context });
  },

  rewriteSequence(content: string, instruction: string): Promise<string> {
    return callFlow('rewriteText', { content, instruction });
  },

  /** `prompt` already holds the context and the instruction (contextAssembler.formatPrompt). */
  rewriteSequenceWithContext(prompt: string): Promise<string> {
    return callFlow('rewriteText', { instruction: prompt });
  },

  deepDevelopCharacter(
    character: { name: string },
    masterStory: string,
    otherCharacters: { name: string }[],
  ): Promise<DeepCharacter> {
    return callFlow('developCharacter', {
      character: {
        name: character.name,
        description: textField(character, 'description'),
        role: textField(character, 'role'),
      },
      story: masterStory,
      otherCharacters: otherCharacters.map((c) => c.name),
    });
  },

  deepDevelopLocation(location: { name: string; description?: string }, masterStory: string): Promise<string> {
    return callFlow('developLocation', {
      location: { name: location.name, description: location.description },
      story: masterStory,
    });
  },

  generateProjectBrief(context: string): Promise<ProjectBrief> {
    return callFlow('projectBrief', { context });
  },

  generateStoryBible(context: string): Promise<StoryBible> {
    return callFlow('storyBible', { context });
  },

  generateTreatment(context: string): Promise<SequenceItem[]> {
    return callFlow('treatment', { context });
  },

  generateSequences(treatmentNode: string, context: string): Promise<SequenceItem[]> {
    return callFlow('sequences', { treatmentNode, context });
  },

  generateDialogueScenes(treatmentNode: string, sequences: string, context: string): Promise<SequenceItem[]> {
    return callFlow('dialogueScenes', { treatmentNode, sequences, context });
  },

  /** Shot lists for up to 4 scenes in one call, in the order given. */
  generateTechnicalBreakdownBatch(scenes: { title: string; content: string }[], context: string): Promise<Shot[][]> {
    return callFlow('technicalBreakdown', { scenes, context });
  },

  async generateTechnicalBreakdown(sceneTitle: string, sceneContent: string, context: string): Promise<Shot[]> {
    const [shots] = await callFlow('technicalBreakdown', { scenes: [{ title: sceneTitle, content: sceneContent }], context });
    return shots ?? [];
  },

  /** Image data URLs. Throws AiError IMAGE_REQUIRES_BILLING when the server has image generation off. */
  generateCharacterViews(options: {
    prompt: string;
    referenceImageUrl?: string;
    kind?: 'character' | 'location';
  }): Promise<string[]> {
    return callFlow('characterImage', options);
  },
};
