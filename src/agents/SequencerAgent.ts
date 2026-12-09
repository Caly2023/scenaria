import { BaseStageAgent, sequenceMetadata } from './BaseStageAgent';
import type { AgentOutput, ContentPrimitive, ProjectContext } from '../types/stageContract';
import { geminiService } from '../services/geminiService';

export class SequencerAgent extends BaseStageAgent {
  readonly stageId = 'Sequencer' as const;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const treatment = context.stageContents['Treatment'] || [];
    if (!treatment.length) throw new Error('Le traitement est vide : générez-le avant le séquencier.');

    const unifiedCtx = await this.getUnifiedContext(context);
    const content: ContentPrimitive[] = [];
    for (const node of treatment) {
      const items = await this.track(() =>
        geminiService.generateSequences(`[${node.title}]\n${node.content}`, unifiedCtx),
      );
      for (const item of items) {
        const index = content.length;
        content.push(
          this.buildPrimitive(`seq_${index}`, item.title || `Séquence ${index + 1}`, item.content, 'sequence', index, {
            metadata: { treatmentNodeId: node.id, ...sequenceMetadata(item) },
          }),
        );
      }
    }
    return this.withEvaluation(content, context);
  }
}
