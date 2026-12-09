import { BaseStageAgent } from './BaseStageAgent';
import type { AgentOutput, ContentPrimitive, ProjectContext } from '../types/stageContract';
import { geminiService } from '../services/geminiService';

export class ProjectBriefAgent extends BaseStageAgent {
  readonly stageId = 'Project Brief' as const;

  async generate(context: ProjectContext): Promise<AgentOutput> {
    const unifiedCtx = await this.getUnifiedContext(context);
    const brief = await this.track(() => geminiService.generateProjectBrief(unifiedCtx));
    const content: ContentPrimitive[] = [
      this.buildPrimitive('brief_logline', 'Logline', brief.logline, 'logline', 1),
      this.buildPrimitive('brief_synopsis', 'Synopsis', brief.synopsis, 'synopsis', 2),
      this.buildPrimitive('brief_notes', 'Production Notes', brief.productionNotes, 'notes', 3),
    ];
    return this.withEvaluation(content, context);
  }
}
