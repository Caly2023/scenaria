/**
 * BASE STAGE AGENT — shared logic for the six stage agents.
 *
 * - generate() and updatePrimitive() throw on failure (AiError from the flow
 *   client): callers show the error and keep the existing content.
 * - evaluate() never throws: an analysis that cannot be produced is replaced by
 *   a neutral one, so a failed evaluation never hides generated content.
 * - No retries here: the server already falls back across models.
 */

import type {
  AgentOutput,
  ContentPrimitive,
  IStageAgent,
  ProjectContext,
  StageAnalysis,
  StageState,
} from '../types/stageContract';
import type { ProjectMetadata, WorkflowStage } from '../types';
import type { StageInsight } from '../services/ai/server/contracts';
import { contextAssembler } from '../services/context';
import { telemetryService } from '../services/telemetryService';
import { geminiService } from '../services/geminiService';

export abstract class BaseStageAgent implements IStageAgent {
  abstract readonly stageId: WorkflowStage;

  abstract generate(context: ProjectContext): Promise<AgentOutput>;

  /** Text sent to the stage evaluation. Override to summarise large stages. */
  protected insightText(content: ContentPrimitive[]): string {
    return content.map((p) => `[${p.title}]\n${p.content}`).join('\n\n');
  }

  /** Analysis shown when the stage has no content. */
  protected emptyAnalysis(): StageAnalysis {
    return this.buildAnalysis("Cette étape n'a pas encore de contenu.");
  }

  /** Deterministic mapping from an analysis to a stage state. */
  computeState(analysis: StageAnalysis): StageState {
    if (!analysis?.evaluation?.trim()) return 'empty';
    const issueCount = analysis.issues?.length ?? 0;
    const recCount = analysis.recommendations?.length ?? 0;
    if (issueCount === 0 && recCount === 0) return 'excellent';
    if (issueCount <= 1 && recCount <= 2) return 'good';
    return 'needs_improvement';
  }

  async updatePrimitive(
    primitiveId: string,
    instruction: string,
    currentContent: ContentPrimitive[],
    context: ProjectContext,
  ): Promise<AgentOutput> {
    const current = currentContent.find((p) => p.id === primitiveId);
    if (!current) throw new Error(`Primitive ${primitiveId} not found in ${this.stageId}`);
    const unifiedCtx = await this.getUnifiedContext(context);
    const refined = await this.track(() =>
      geminiService.refineStageContent(this.stageId, current.content, instruction, unifiedCtx),
    );
    const updated = currentContent.map((p) => (p.id === primitiveId ? { ...p, content: refined, agentGenerated: true } : p));
    return { ...(await this.evaluate(updated, context)), content: updated };
  }

  async evaluate(content: ContentPrimitive[], context: ProjectContext): Promise<Pick<AgentOutput, 'analysis' | 'state'>> {
    if (content.length === 0) return { analysis: this.emptyAnalysis(), state: 'empty' };
    try {
      const unifiedCtx = await this.getUnifiedContext(context);
      const insight = await this.track(() =>
        geminiService.generateStageInsight(this.stageId, this.insightText(content), unifiedCtx),
      );
      const analysis = this.analysisFromInsight(insight);
      return { analysis, state: this.computeState(analysis) };
    } catch (error) {
      console.warn(`[${this.stageId}] evaluation unavailable:`, error);
      return { analysis: this.buildAnalysis('Analyse indisponible pour le moment.'), state: 'good' };
    }
  }

  protected analysisFromInsight(insight: StageInsight): StageAnalysis {
    return {
      ...this.buildAnalysis(insight.evaluation, insight.issues, insight.recommendations, insight.suggestedPrompt),
      isReady: insight.isReady,
      ...(insight.score !== undefined ? { score: insight.score } : {}),
    };
  }

  protected buildAnalysis(
    evaluation: string,
    issues: string[] = [],
    recommendations: string[] = [],
    suggestedPrompt?: string,
  ): StageAnalysis {
    return {
      evaluation,
      issues: issues.filter(Boolean),
      recommendations: recommendations.filter(Boolean),
      ...(suggestedPrompt ? { suggestedPrompt } : {}),
      updatedAt: Date.now(),
    };
  }

  /** Generates content, then evaluates it. */
  protected async withEvaluation(content: ContentPrimitive[], context: ProjectContext): Promise<AgentOutput> {
    return { ...(await this.evaluate(content, context)), content };
  }

  /** Records the AI call's latency and outcome; never retries. */
  protected async track<T>(fn: () => Promise<T>): Promise<T> {
    const start = Date.now();
    try {
      const result = await fn();
      telemetryService.trackAiOperation(this.stageId, Date.now() - start, true);
      return result;
    } catch (error) {
      telemetryService.trackAiOperation(this.stageId, Date.now() - start, false);
      throw error;
    }
  }

  protected buildPrimitive(
    id: string,
    title: string,
    content: string,
    primitiveType: string,
    order: number,
    extra?: Record<string, unknown>,
  ): ContentPrimitive {
    return { id, title, content, primitiveType, order, agentGenerated: true, agentVersion: '3.0', ...extra };
  }

  /** The unified, formatted project context for this stage. */
  protected async getUnifiedContext(context: ProjectContext): Promise<string> {
    const payload = await contextAssembler.buildPayloadFromProjectContext(
      context as unknown as {
        metadata: ProjectMetadata;
        stageContents: Record<string, ContentPrimitive[]>;
        stageAnalyses: Record<string, unknown>;
      },
      this.stageId,
    );
    return contextAssembler.formatPrompt(payload, '');
  }
}

/** Metadata stored on sequence-like primitives. */
export function sequenceMetadata(item: {
  emotionalShift?: string;
  conflict?: string;
  visualFocus?: string;
  characterIds?: string[];
  locationIds?: string[];
}): Record<string, unknown> {
  return {
    emotionalShift: item.emotionalShift,
    conflict: item.conflict,
    visualFocus: item.visualFocus,
    characterIds: item.characterIds,
    locationIds: item.locationIds,
  };
}
