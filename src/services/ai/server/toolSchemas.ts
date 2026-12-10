/**
 * SCRIPT DOCTOR TOOLS — declared once.
 *
 * The server builds Genkit tools from this list (`ai.dynamicTool`, see
 * services/ai/flows/scriptDoctor.ts) and validates every tool request the model
 * makes against `input` before returning it. The browser runs the matching
 * handler from ./index.ts with arguments that already passed validation.
 *
 * Runtime: server only (Genkit's zod). Client code uses the types below with
 * `import type`.
 */
import 'server-only';
import { z } from 'genkit';
import { QUESTION_LIMITS, QuestionSchema, STAGE_NAMES, StageInsightSchema, StageNameSchema } from './contracts';

const id = () => z.string().min(1).max(256).describe('primitive_id exact, tiré de la carte des IDs');
const text = (max = 100_000) => z.string().max(max);

const PrimitiveFieldsSchema = z.object({
  title: text(500).optional(),
  content: text().optional(),
  primitiveType: text(64)
    .optional()
    .describe('Type de la primitive : "character", "location", "sequence", "script_scene", "shot"…'),
});

const NewPrimitiveSchema = z.object({
  title: text(500),
  content: text(),
  primitiveType: text(64).describe('OBLIGATOIRE : "character", "location", "treatment_section", "sequence", "script_scene", "shot"…'),
});

const MetadataPatchSchema = z.object({
  title: text(500).optional(),
  format: text(200).optional(),
  genre: text(200).optional(),
  tone: text(200).optional(),
  logline: text(5_000).optional(),
  languages: z.array(text(100)).max(20).optional(),
  targetDuration: text(100).optional(),
  synopsis: text().optional(),
  productionNotes: text().optional(),
});

export const SCRIPT_DOCTOR_TOOLS = [
  // ── Perception ─────────────────────────────────────────────────────────────
  {
    name: 'fetch_project_state',
    description: 'Liste les étapes, leur nombre de primitives et la carte complète des IDs.',
    input: z.object({}),
  },
  {
    name: 'get_stage_structure',
    description: "Structure complète d'une étape : IDs, titres, ordre et aperçu du contenu de chaque primitive.",
    input: z.object({ stage_id: StageNameSchema }),
  },
  {
    name: 'research_context',
    description: "Contenu complet d'une étape précédente (avec les primitive_id) pour vérifier la cohérence.",
    input: z.object({ stageName: StageNameSchema }),
  },
  {
    name: 'fetch_character_details',
    description: "Fiche complète d'un personnage à partir de son primitive_id.",
    input: z.object({ characterId: id() }),
  },
  {
    name: 'search_project_content',
    description: 'Recherche un mot-clé dans toutes les primitives du projet.',
    input: z.object({ query: text(500).min(1) }),
  },
  {
    name: 'run_project_diagnostics',
    description: 'Analyse globale de cohérence : prérequis, trous narratifs et contradictions entre étapes.',
    input: z.object({}),
  },

  // ── Mutation ───────────────────────────────────────────────────────────────
  {
    name: 'sync_metadata',
    description: "Met à jour l'ADN du projet (titre, ton, genre…). N'envoyer que les champs qui changent.",
    input: z.object({ metadata: MetadataPatchSchema }),
  },
  {
    name: 'update_primitives',
    description: 'Modifie une ou plusieurs primitives existantes (tableau, même pour une seule). IDs exacts de la carte des IDs.',
    input: z.object({
      stage: StageNameSchema,
      updates: z.array(z.object({ id: id(), fields: PrimitiveFieldsSchema })).min(1).max(100),
    }),
  },
  {
    name: 'execute_multi_stage_fix',
    description: 'Applique des corrections coordonnées sur des primitives de plusieurs étapes.',
    input: z.object({
      fixes: z
        .array(z.object({ id: id(), stage: StageNameSchema, updates: PrimitiveFieldsSchema }))
        .min(1)
        .max(100),
    }),
  },
  {
    name: 'add_primitives',
    description: 'Ajoute une ou plusieurs primitives à une étape (tableau, même pour une seule).',
    input: z.object({ stage: StageNameSchema, primitives: z.array(NewPrimitiveSchema).min(1).max(100) }),
  },
  {
    name: 'delete_primitives',
    description: 'Supprime une ou plusieurs primitives par leur primitive_id.',
    input: z.object({ stage: StageNameSchema, ids: z.array(id()).min(1).max(100) }),
  },
  {
    name: 'restructure_stage',
    description:
      "Remplace toutes les primitives d'une étape par une nouvelle liste. Les primitives absentes de la liste sont supprimées. À utiliser avec prudence.",
    input: z.object({
      stage: StageNameSchema,
      primitives: z
        .array(NewPrimitiveSchema.extend({ id: id().optional().describe('primitive_id à conserver ; absent = nouvelle primitive') }))
        .max(200),
    }),
  },

  // ── Analysis ───────────────────────────────────────────────────────────────
  {
    name: 'update_stage_insight',
    description: "Enregistre l'analyse professionnelle d'une étape et indique si elle est prête.",
    input: z.object({ stage: StageNameSchema, insight: StageInsightSchema }),
  },

  // ── UI feedback ────────────────────────────────────────────────────────────
  {
    name: 'update_agent_status',
    description: "Affiche un court statut de l'agent dans l'interface.",
    input: z.object({ status: text(200), thinking: text(2_000).optional() }),
  },
  {
    name: 'set_suggested_actions',
    description: "Propose 2 ou 3 actions courtes à l'utilisateur.",
    input: z.object({ actions: z.array(text(200)).max(5) }),
  },
  {
    name: 'ask_questions',
    description:
      "Pose tes questions sous forme de questionnaire : 1 à 5 questions, chacune avec 2 à 4 propositions de réponse courtes et concrètes. L'utilisateur répond dans un seul message.",
    input: z.object({ questions: z.array(QuestionSchema).min(1).max(QUESTION_LIMITS.questions) }),
  },

  // ── Workflow ───────────────────────────────────────────────────────────────
  {
    name: 'trigger_stage_generation',
    description: "Lance la génération IA d'une étape. force=true régénère même si l'étape a déjà du contenu (le contenu n'est remplacé qu'après une génération réussie).",
    input: z.object({ stage: StageNameSchema, force: z.boolean().optional() }),
  },
  {
    name: 'approve_stage',
    description: "Valide formellement une étape et fait avancer le projet à l'étape suivante.",
    input: z.object({ stage: StageNameSchema }),
  },
  {
    name: 'navigate_to_stage',
    description: "Affiche une étape à l'utilisateur pendant l'explication.",
    input: z.object({ stage: StageNameSchema }),
  },

  // ── Safety & platform ──────────────────────────────────────────────────────
  {
    name: 'undo_last_action',
    description: "Annule la dernière modification (ajout, mise à jour ou suppression) faite par l'agent.",
    input: z.object({}),
  },
  {
    name: 'export_project_document',
    description: 'Télécharge le projet (ou une étape) en Markdown, JSON ou texte.',
    input: z.object({
      format: z.enum(['markdown', 'json', 'txt']).optional(),
      stage: z.enum([...STAGE_NAMES, 'all']).optional(),
    }),
  },
] as const;

type ScriptDoctorTool = (typeof SCRIPT_DOCTOR_TOOLS)[number];
export type ScriptDoctorToolName = ScriptDoctorTool['name'];

const TOOLS_BY_NAME = new Map<string, ScriptDoctorTool>(SCRIPT_DOCTOR_TOOLS.map((tool) => [tool.name, tool]));

/** Returns null when `input` is valid for the tool, otherwise a short reason. */
export function validateToolInput(name: string, input: unknown): string | null {
  const tool = TOOLS_BY_NAME.get(name);
  if (!tool) return `Outil inconnu : ${name}`;
  const parsed = tool.input.safeParse(input ?? {});
  if (parsed.success) return null;
  return parsed.error.issues
    .slice(0, 5)
    .map((issue) => `${issue.path.join('.') || '(racine)'} : ${issue.message}`)
    .join(' ; ');
}
