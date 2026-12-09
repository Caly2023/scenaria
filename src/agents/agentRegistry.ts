import type { IStageAgent } from '../types/stageContract';
import type { WorkflowStage } from '../types';
import { stageRegistry } from '../config/stageRegistry';
import { ProjectBriefAgent } from './ProjectBriefAgent';
import { StoryBibleAgent } from './StoryBibleAgent';
import { TreatmentAgent } from './TreatmentAgent';
import { SequencerAgent } from './SequencerAgent';
import { DialogueContinuityAgent } from './DialogueContinuityAgent';
import { BreakdownAgent } from './BreakdownAgent';

const AGENTS: Record<WorkflowStage, IStageAgent> = {
  'Project Brief': new ProjectBriefAgent(),
  'Story Bible': new StoryBibleAgent(),
  Treatment: new TreatmentAgent(),
  Sequencer: new SequencerAgent(),
  'Dialogue Continuity': new DialogueContinuityAgent(),
  'Technical Breakdown': new BreakdownAgent(),
};

export const agentRegistry = {
  /** The agent of a stage (names are normalised by the stage registry), or null. */
  async get(stageId: string): Promise<IStageAgent | null> {
    if (!stageId) return null;
    let id = stageId;
    try {
      id = stageRegistry.get(stageId).id;
    } catch {
      // Unknown to the stage registry: try the literal name.
    }
    return Object.prototype.hasOwnProperty.call(AGENTS, id) ? AGENTS[id as WorkflowStage] : null;
  },
};
