import { BaseStageAgent, sequenceMetadata } from './BaseStageAgent';
import type { AgentOutput, ContentPrimitive, ProjectContext } from '../types/stageContract';
import { geminiService } from '../services/geminiService';

export class DialogueContinuityAgent extends BaseStageAgent {
  readonly stageId = 'Dialogue Continuity' as const;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const treatment = context.stageContents['Treatment'] || [];
    const sequences = context.stageContents['Sequencer'] || [];
    if (!treatment.length || !sequences.length) {
      throw new Error('Le traitement ou le séquencier est vide : générez-les avant la continuité dialoguée.');
    }

    const unifiedCtx = await this.getUnifiedContext(context);
    const content: ContentPrimitive[] = [];
    for (const node of treatment) {
      const related = sequences.filter((s) => s.metadata?.treatmentNodeId === node.id);
      if (related.length === 0) continue;
      const items = await this.track(() =>
        geminiService.generateDialogueScenes(
          `[${node.title}]\n${node.content}`,
          related.map((s) => `[${s.title}]\n${s.content}`).join('\n\n'),
          unifiedCtx,
        ),
      );
      for (const item of items) {
        const index = content.length;
        content.push(
          this.buildPrimitive(`scene_${index}`, item.title || `Scène ${index + 1}`, item.content, 'script_scene', index, {
            metadata: { treatmentNodeId: node.id, ...sequenceMetadata(item) },
          }),
        );
      }
    }
    return this.withEvaluation(content, context);
  }
}
