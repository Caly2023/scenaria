import { BaseStageAgent, sequenceMetadata } from './BaseStageAgent';
import type { AgentOutput, ProjectContext } from '../types/stageContract';
import { geminiService } from '../services/geminiService';

export class TreatmentAgent extends BaseStageAgent {
  readonly stageId = 'Treatment' as const;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const unifiedCtx = await this.getUnifiedContext(context);
    const nodes = await this.track(() => geminiService.generateTreatment(unifiedCtx));
    const content = nodes.map((node, i) =>
      this.buildPrimitive(`treatment_${i + 1}`, node.title || `Section ${i + 1}`, node.content, 'treatment_section', i + 1, {
        metadata: sequenceMetadata(node),
      }),
    );
    return this.withEvaluation(content, context);
  }
}
