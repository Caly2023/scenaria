/**
 * The server API as plain types, for code shared by the web and mobile apps.
 * They mirror the zod contracts (src/services/ai/server/contracts.ts); the
 * web typecheck fails if they drift (see __tests__/contracts.test.ts).
 */

/** The six stages, in order, with the Firestore subcollection of their content. */
export const STAGES = [
  { id: 'Project Brief', collection: 'brief_primitives' },
  { id: 'Story Bible', collection: 'bible_primitives' },
  { id: 'Treatment', collection: 'treatment_primitives' },
  { id: 'Sequencer', collection: 'sequencer_primitives' },
  { id: 'Dialogue Continuity', collection: 'dialogue_primitives' },
  { id: 'Technical Breakdown', collection: 'breakdown_primitives' },
] as const;

export type StageName = (typeof STAGES)[number]['id'];

export function isStageName(value: unknown): value is StageName {
  return STAGES.some((stage) => stage.id === value);
}

/** One question of a questionnaire: a short label and 2 to 4 proposals. */
export interface Question {
  question: string;
  options: string[];
}

/** What the discovery assistant extracts once the concept is ready. */
export interface ProjectExtraction {
  metadata: {
    title: string;
    format: string;
    genre: string;
    tone: string;
    languages: string[];
    targetDuration: string;
  };
  logline: string;
  synopsis: string;
  productionNotes: string;
}

/** @public Used by the mobile app. */
export type InterfaceLanguage = 'fr' | 'en';

export interface DiscoveryTurn {
  role: 'user' | 'model';
  text: string;
  /** The questionnaire of an assistant turn, sent back so it remembers what it asked. */
  questions?: Question[];
}

export interface DiscoveryChatInput {
  idea: string;
  language?: InterfaceLanguage;
  messages: DiscoveryTurn[];
}

export interface DiscoveryChatOutput {
  text: string;
  extracted: ProjectExtraction | null;
  questions: Question[];
}

/** One part of a Genkit message, as the Script Doctor stores and sends it back. */
export interface ChatPart {
  text?: string;
  reasoning?: string;
  toolRequest?: { name: string; ref?: string; input?: unknown };
  toolResponse?: { name: string; ref?: string; output?: unknown };
  metadata?: Record<string, unknown>;
}

export interface ChatMessage {
  role: 'user' | 'model' | 'tool';
  content: ChatPart[];
  metadata?: Record<string, unknown>;
}

export type Complexity = 'simple' | 'moderate' | 'complex';

export interface InvalidToolRequest {
  name: string;
  ref?: string;
  error: string;
}

export interface ScriptDoctorInput {
  messages: ChatMessage[];
  context: string;
  activeStage: StageName;
  complexity?: Complexity;
}

export interface ScriptDoctorOutput {
  message: ChatMessage;
  /** Tool requests whose arguments failed validation: answer them with an error, do not run them. */
  invalidToolRequests: InvalidToolRequest[];
}

/** A tool the model asked the Script Doctor to run. */
export interface ToolCall {
  name: string;
  args?: Record<string, unknown>;
  ref?: string;
}

/**
 * The flows the mobile app calls (the web app types every flow from the contracts).
 * @public
 */
export interface SharedFlows {
  discoveryChat: { input: DiscoveryChatInput; output: DiscoveryChatOutput };
  scriptDoctor: { input: ScriptDoctorInput; output: ScriptDoctorOutput };
}
