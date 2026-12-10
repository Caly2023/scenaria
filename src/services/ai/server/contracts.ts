/**
 * AI CONTRACTS — one source of truth for every flow's input and output.
 *
 * Runtime: server only. These schemas use Genkit's own zod (`z` from 'genkit'),
 * which cannot be bundled for the browser, so client code imports the derived
 * TypeScript types with `import type` only (erased at build time). The
 * `server-only` import below turns an accidental runtime import from client code
 * into a build error.
 *
 * The route validates each request body with `FLOW_CONTRACTS[name].input`
 * (400 INVALID_INPUT on failure) before running the flow.
 */
import 'server-only';
import { z } from 'genkit';
import { isAllowedMediaUrl, ALLOWED_MEDIA_URL_PATTERN } from '@/lib/server/requestGuards';

// ── Limits ───────────────────────────────────────────────────────────────────

const MAX_SHORT = 500;
const MAX_TEXT = 100_000;
/** Project context strings carry every stage; the route also caps the body at 2 MB. */
const MAX_CONTEXT = 400_000;

const shortText = () => z.string().max(MAX_SHORT);
const longText = () => z.string().max(MAX_TEXT);
const contextText = () => z.string().max(MAX_CONTEXT);

// ── Shared vocabulary ────────────────────────────────────────────────────────

export const STAGE_NAMES = [
  'Project Brief',
  'Story Bible',
  'Treatment',
  'Sequencer',
  'Dialogue Continuity',
  'Technical Breakdown',
] as const;
export const StageNameSchema = z.enum(STAGE_NAMES);

/** Inline images or the app's own Cloudinary assets (see requestGuards.ts). */
const MediaUrlSchema = z
  .string()
  .max(10 * 1024 * 1024)
  .regex(ALLOWED_MEDIA_URL_PATTERN)
  .refine((url) => isAllowedMediaUrl(url), { message: 'Media URL not allowed' });

// ── Model output schemas ─────────────────────────────────────────────────────

export const StageInsightSchema = z.object({
  evaluation: z.string().describe("Évaluation narrative professionnelle de l'étape, en Markdown."),
  isReady: z.boolean().describe("Vrai seulement si l'étape passe la barre de qualité et peut passer à la suite."),
  issues: z.array(z.string()).describe('Faiblesses, manques ou contradictions identifiés.'),
  recommendations: z.array(z.string()).describe("Pistes d'amélioration concrètes."),
  suggestedPrompt: z.string().optional().describe("Consigne que l'utilisateur peut donner au Script Doctor pour corriger les problèmes."),
  score: z.number().optional().describe('Note de qualité de 0 à 100.'),
});

export const SequenceItemSchema = z.object({
  title: z.string().describe('Titre ou intitulé de séquence (ex. « INT. CUISINE - JOUR »).'),
  content: z.string().describe('Texte de la section, en Markdown.'),
  emotionalShift: z.string().optional().describe('Évolution émotionnelle (valeur de la scène).'),
  conflict: z.string().optional().describe('Conflit central.'),
  visualFocus: z.string().optional().describe('Métaphores visuelles, lumière, caméra.'),
  characterIds: z.array(z.string()).optional().describe('Noms ou identifiants des personnages présents.'),
  locationIds: z.array(z.string()).optional().describe('Noms ou identifiants des lieux.'),
});

export const ShotSchema = z.object({
  title: z.string().describe('Identifiant du plan (ex. « Plan 1 — Établissement »).'),
  content: z.string().describe("Description visuelle de l'action dans le plan (Markdown)."),
  shotType: z.string().describe('Cadrage : GGG, GG, G, TG, MT, PA, PM, PMI, PP, GPP, TGP, DT, INS.'),
  angle: z.string().describe('Axe de prise de vue.'),
  cameraMovement: z.string().describe('Mouvement de caméra.'),
  lens: z.string().optional().describe('Focale (ex. 35mm, 85mm).'),
  frameRate: z.string().optional().describe('Cadence (ex. 24fps, 120fps).'),
  lighting: z.string().optional().describe('Éclairage du plan.'),
  soundDesign: z.string().optional().describe('Son, ambiance, musique, bruitage.'),
  duration: z.string().optional().describe('Durée estimée (ex. « 4s »).'),
  notes: z.string().optional().describe('Notes réalisation / image, matériel, VFX.'),
  characterIds: z.array(z.string()).optional(),
  locationId: z.string().optional(),
  sceneTitle: z.string().optional().describe('Titre de la scène parente.'),
});

export const DeepCharacterSchema = z.object({
  nowStory: z.object({
    tags: z.array(z.string()).describe('Traits de personnalité.'),
    physical: z.string().describe('Description physique.'),
    wantsNeeds: z.string().describe('Désir conscient face au besoin profond.'),
  }),
  backStory: z.string().describe('Passé et blessure fondatrice.'),
  forwardStory: z.string().describe('Arc de transformation.'),
  relationshipMap: z.string().describe('Relations avec les autres personnages.'),
});

export const ProjectBriefSchema = z.object({
  logline: z.string().describe('Une phrase : protagoniste, objectif, conflit central.'),
  synopsis: z.string().describe('Synopsis complet et immersif.'),
  productionNotes: z.string().describe("Note d'intention et vision de réalisation."),
});

const ReferencePromptSchema = z.object({
  prompt: z.string().describe("Prompt détaillé de génération d'image."),
  description: z.string().describe("Ce que montre l'image."),
});

const StoryBibleCharacterSchema = z.object({
  name: z.string(),
  role: z.string(),
  age: z.string(),
  description: z.string().describe('Apparence physique détaillée, manières, première impression.'),
  backstory: z.string(),
  desire: z.string(),
  wound: z.string(),
  flaw: z.string(),
  arc: z.string(),
  voice: z.string(),
  relationships: z.string(),
  referencePrompts: z.array(ReferencePromptSchema),
  tier: z.enum(['main', 'secondary', 'minor']),
});

const StoryBibleLocationSchema = z.object({
  name: z.string(),
  type: z.string(),
  description: z.string().describe('Description physique concrète et sensorielle du lieu.'),
  atmosphere: z.string(),
  symbolism: z.string(),
  narrativeRole: z.string(),
  timeOfDay: z.string(),
  referencePrompts: z.array(ReferencePromptSchema),
});

export const StoryBibleSchema = z.object({
  characters: z.array(StoryBibleCharacterSchema),
  locations: z.array(StoryBibleLocationSchema),
});

/** Input of the discovery chat's `extractProjectData` tool: every field required. */
export const ProjectExtractionSchema = z.object({
  metadata: z.object({
    title: z.string().describe('Titre du projet.'),
    format: z.string().describe('Format (court métrage, long métrage, série…).'),
    genre: z.string().describe('Genre principal.'),
    tone: z.string().describe('Ton général.'),
    languages: z.array(z.string()).describe('Langues du film.'),
    targetDuration: z.string().describe('Durée visée.'),
  }),
  logline: z.string().describe('Une phrase magnétique : personnage, but, conflit central.'),
  synopsis: z
    .string()
    .describe('Synopsis complet et immersif (600 à 800 mots) : arc, battements dramatiques, climax, résolution.'),
  productionNotes: z
    .string()
    .describe("Note d'intention et vision de réalisation (800 mots ou plus) : image, caméra, lumière, son, références."),
});

/** Limits of the discovery questionnaire (one assistant turn). */
export const QUESTION_LIMITS = { questions: 5, minOptions: 2, maxOptions: 4, question: 200, option: 120 } as const;

/** One question of the discovery questionnaire: a short label and 2 to 4 short answers to pick from. */
export const QuestionSchema = z.object({
  question: z.string().trim().min(1).max(QUESTION_LIMITS.question).describe('Intitulé court de la question (une phrase).'),
  options: z
    .array(z.string().trim().min(1).max(QUESTION_LIMITS.option))
    .min(QUESTION_LIMITS.minOptions)
    .max(QUESTION_LIMITS.maxOptions)
    .describe('2 à 4 réponses possibles, courtes et concrètes, propres à cette histoire.'),
});

/** What the client stores and edits after discovery (every field optional). */
export const ExtractedDataSchema = z.object({
  metadata: z
    .object({
      title: z.string().optional(),
      format: z.string().optional(),
      genre: z.string().optional(),
      tone: z.string().optional(),
      languages: z.array(z.string()).optional(),
      targetDuration: z.string().optional(),
      logline: z.string().optional(),
      synopsis: z.string().optional(),
      productionNotes: z.string().optional(),
    })
    .optional(),
  logline: z.string().optional(),
  synopsis: z.string().optional(),
  productionNotes: z.string().optional(),
});

// ── Chat messages (Script Doctor) ────────────────────────────────────────────

/**
 * One part of a chat turn, as Genkit returns it, restricted to what the Script
 * Doctor needs. `metadata` carries Gemini's thought signatures, which must be
 * sent back unchanged for multi-turn function calling.
 */
const ChatPartSchema = z.object({
  text: longText().optional(),
  reasoning: longText().optional(),
  toolRequest: z
    .object({ name: z.string().max(64), ref: z.string().max(256).optional(), input: z.unknown().optional() })
    .optional(),
  toolResponse: z
    .object({ name: z.string().max(64), ref: z.string().max(256).optional(), output: z.unknown().optional() })
    .optional(),
  metadata: z.record(z.unknown()).optional(),
});

/** No `system` role: system prompts are owned by the server. */
const ChatMessageSchema = z.object({
  role: z.enum(['user', 'model', 'tool']),
  content: z.array(ChatPartSchema).max(64),
  metadata: z.record(z.unknown()).optional(),
});

const ComplexitySchema = z.enum(['simple', 'moderate', 'complex']);

const InvalidToolRequestSchema = z.object({
  name: z.string(),
  ref: z.string().optional(),
  error: z.string(),
});

// ── Flow contracts ───────────────────────────────────────────────────────────

const SequenceListOutput = z.array(SequenceItemSchema);

export const FLOW_CONTRACTS = {
  stageInsight: {
    input: z.object({ stage: StageNameSchema, content: contextText(), context: contextText() }),
    output: StageInsightSchema,
  },
  rewriteText: {
    input: z.object({
      instruction: longText().min(1),
      content: contextText().optional(),
      stage: StageNameSchema.optional(),
      context: contextText().optional(),
    }),
    output: z.string(),
  },
  developCharacter: {
    input: z.object({
      character: z.object({ name: shortText(), description: longText().optional(), role: shortText().optional() }),
      story: contextText(),
      otherCharacters: z.array(shortText()).max(100),
    }),
    output: DeepCharacterSchema,
  },
  developLocation: {
    input: z.object({
      location: z.object({ name: shortText(), description: longText().optional() }),
      story: contextText(),
    }),
    output: z.string(),
  },
  projectBrief: {
    input: z.object({ context: contextText() }),
    output: ProjectBriefSchema,
  },
  storyBible: {
    input: z.object({ context: contextText() }),
    output: StoryBibleSchema,
  },
  treatment: {
    input: z.object({ context: contextText() }),
    output: SequenceListOutput,
  },
  sequences: {
    input: z.object({ treatmentNode: longText(), context: contextText() }),
    output: SequenceListOutput,
  },
  dialogueScenes: {
    input: z.object({ treatmentNode: longText(), sequences: contextText(), context: contextText() }),
    output: SequenceListOutput,
  },
  technicalBreakdown: {
    input: z.object({
      scenes: z.array(z.object({ title: shortText(), content: longText() })).min(1).max(4),
      context: contextText(),
    }),
    /** One shot list per input scene, in the same order. */
    output: z.array(z.array(ShotSchema)),
  },
  scriptDoctor: {
    input: z.object({
      messages: z.array(ChatMessageSchema).min(1).max(200),
      context: contextText(),
      activeStage: StageNameSchema,
      complexity: ComplexitySchema.optional(),
    }),
    output: z.object({
      message: ChatMessageSchema,
      /** Tool requests whose arguments failed validation: answer them with an error, do not run them. */
      invalidToolRequests: z.array(InvalidToolRequestSchema),
    }),
  },
  discoveryChat: {
    input: z.object({
      idea: longText(),
      /** Language of the interface: the assistant answers in it (French when absent). */
      language: z.enum(['fr', 'en']).optional(),
      messages: z
        .array(
          z.object({
            role: z.enum(['user', 'model']),
            text: longText(),
            /** The questionnaire the assistant asked in this turn, so it remembers its questions. */
            questions: z.array(QuestionSchema).max(QUESTION_LIMITS.questions).optional(),
          }),
        )
        .max(100),
    }),
    output: z.object({
      text: z.string(),
      extracted: ProjectExtractionSchema.nullable(),
      /** Questions to answer in the questionnaire; empty when there are none (or once extracted). */
      questions: z.array(QuestionSchema).max(QUESTION_LIMITS.questions),
    }),
  },
  characterImage: {
    input: z.object({
      prompt: z.string().min(1).max(4000),
      referenceImageUrl: MediaUrlSchema.optional(),
      kind: z.enum(['character', 'location']).optional(),
    }),
    /** Image data URLs. */
    output: z.array(z.string()),
  },
} as const;

export type FlowName = keyof typeof FLOW_CONTRACTS;
export type FlowInput<K extends FlowName> = z.input<(typeof FLOW_CONTRACTS)[K]['input']>;
export type FlowOutput<K extends FlowName> = z.infer<(typeof FLOW_CONTRACTS)[K]['output']>;

export function isFlowName(name: string): name is FlowName {
  return Object.prototype.hasOwnProperty.call(FLOW_CONTRACTS, name);
}

// ── Derived types ────────────────────────────────────────────────────────────

export type StageName = z.infer<typeof StageNameSchema>;
export type StageInsight = z.infer<typeof StageInsightSchema>;
export type SequenceItem = z.infer<typeof SequenceItemSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type DeepCharacter = z.infer<typeof DeepCharacterSchema>;
export type ProjectBrief = z.infer<typeof ProjectBriefSchema>;
export type StoryBible = z.infer<typeof StoryBibleSchema>;
export type ProjectExtraction = z.infer<typeof ProjectExtractionSchema>;
export type ExtractedData = z.infer<typeof ExtractedDataSchema>;
export type Question = z.infer<typeof QuestionSchema>;
export type ChatPart = z.infer<typeof ChatPartSchema>;
export type ChatMessage = z.infer<typeof ChatMessageSchema>;
export type Complexity = z.infer<typeof ComplexitySchema>;
export type InvalidToolRequest = z.infer<typeof InvalidToolRequestSchema>;
