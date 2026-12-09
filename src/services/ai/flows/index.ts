import 'server-only';
import type { FlowName } from '../server/contracts';
import {
  dialogueScenes,
  developCharacter,
  developLocation,
  projectBrief,
  rewriteText,
  sequences,
  stageInsight,
  storyBible,
  technicalBreakdown,
  treatment,
} from './text';
import { scriptDoctor } from './scriptDoctor';
import { discoveryChat } from './discoveryChat';
import { characterImage } from './characterImage';

/** Every flow the route exposes; keys match FLOW_CONTRACTS. */
export const flows = {
  stageInsight,
  rewriteText,
  developCharacter,
  developLocation,
  projectBrief,
  storyBible,
  treatment,
  sequences,
  dialogueScenes,
  technicalBreakdown,
  scriptDoctor,
  discoveryChat,
  characterImage,
} satisfies Record<FlowName, unknown>;

export { IMAGE_REQUIRES_BILLING } from './characterImage';
