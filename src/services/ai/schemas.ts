import { z } from 'genkit';

// ── Shot / Plan (Technical Breakdown) ────────────────────────────────────────

export const ShotTypeEnum = z.enum([
  'GGG', // Grand Grand Grand (drone/extrême large)
  'GG',  // Grand Grand (très grand angle)
  'G',   // Grand (plan d'ensemble)
  'TG',  // Très Grand
  'MT',  // Moyen Taille (plan de taille)
  'PA',  // Plan Américain (mi-cuisses)
  'PM',  // Plan Moyen (plein pied)
  'PMI', // Plan Moyen Inférieur
  'PP',  // Plan Poitrine
  'GPP', // Gros Plan Poitrine
  'TGP', // Très Gros Plan
  'DT',  // Détail
  'INS', // Insert
]);

export const CameraAngleEnum = z.enum([
  'Niveau',
  'Plongée',
  'Contre-plongée',
  'Plongée Extrême',
  'Contre-plongée Extrême',
  'Dutch',
  'Zénith',
  'Nadir',
]);

export const CameraMovementEnum = z.enum([
  'Fixe',
  'Panoramique H',
  'Panoramique V',
  'Travelling Avant',
  'Travelling Arrière',
  'Travelling Latéral Gauche',
  'Travelling Latéral Droit',
  'Dolly In',
  'Dolly Out',
  'Steadicam',
  'Main Levée',
  'Grue',
  'Drone',
  'Zoom In',
  'Zoom Out',
  'Arc',
  'Combiné',
]);

export const ShotSchema = z.object({
  title:          z.string().describe('Identifiant du plan (ex: "Plan 1 — Établissement")'),
  content:        z.string().describe('Description visuelle complète de l\'action dans le plan (markdown)'),
  shotType:       z.string().describe('Cadrage: GG, G, TG, MT, PA, PM, PMI, PP, GPP, TGP, DT, INS'),
  angle:          z.string().describe('Axe de prise de vue'),
  cameraMovement: z.string().describe('Mouvement caméra'),
  lens:           z.string().optional().describe('Focale (ex: 35mm, 85mm, Zoom 24-70mm)'),
  frameRate:      z.string().optional().describe('Cadence (ex: 24fps, 120fps slow-motion)'),
  lighting:       z.string().optional().describe('Description de l\'éclairage'),
  soundDesign:    z.string().optional().describe('Son, ambiance, musique, bruitage'),
  duration:       z.string().optional().describe('Durée estimée du plan (ex: "4s", "12s")'),
  notes:          z.string().optional().describe('Notes réalisation/DP, matériel spécial, VFX'),
  characterIds:   z.array(z.string()).optional(),
  locationId:     z.string().optional(),
  sceneTitle:     z.string().optional().describe('Titre de la scène parente'),
  parentSceneId:  z.string().optional().describe('ID Firestore de la scène parente dans Dialogue Continuity'),
});

export const ShotListSchema = z.array(ShotSchema);

export const MetadataSchema = z.object({
  title: z.string().optional(),
  format: z.string().optional(),
  genre: z.string().optional(),
  tone: z.string().optional(),
  logline: z.string().optional(),
  languages: z.array(z.string()).optional(),
  targetDuration: z.string().optional(),
  productionNotes: z.string().optional(),
  synopsis: z.string().optional(),
}).passthrough();

export const SCRIPT_DOCTOR_FUNCTION_DECLARATIONS = [
  { name: 'fetch_project_state',     description: 'Retrieves the complete list of stages, their primitive counts, and the full ID-MAP.',                                                parameters: { type: 'OBJECT', properties: {} } },
  { name: 'get_stage_structure',     description: 'Retrieve the complete structure of any stage with all primitive IDs, titles, order indices, and content previews.',                  parameters: { type: 'OBJECT', properties: { stage_id:    { type: 'STRING', description: 'The stage identifier' } },            required: ['stage_id'] } },
  { name: 'research_context',        description: 'Pull full content from any previous stage for coherence checks. Returns data with primitive_ids.',                                   parameters: { type: 'OBJECT', properties: { stageName:   { type: 'STRING', description: 'The stage name to research' } },        required: ['stageName'] } },
  { name: 'fetch_character_details', description: 'Retrieve full details for a specific character using its primitive_id.',                                                             parameters: { type: 'OBJECT', properties: { characterId: { type: 'STRING', description: 'The character primitive_id' } },        required: ['characterId'] } },
  { name: 'search_project_content',  description: 'Search across all project primitives and stages for a keyword or query.',                                                            parameters: { type: 'OBJECT', properties: { query:       { type: 'STRING', description: 'The search keyword' } },                 required: ['query'] } },
  { name: 'update_primitives',       description: 'Submit modifications for multiple primitives at once. If updating just one, pass an array with a single element. IDs MUST be valid primitive_ids from the ID-MAP.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING' }, updates: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, fields: { type: 'OBJECT', properties: { title: { type: 'STRING' }, content: { type: 'STRING' }, primitiveType: { type: 'STRING', description: 'CRITICAL: Must specify type, e.g. "character", "location", "scene", "beat"' } } } }, required: ['id', 'fields'] } } }, required: ['stage', 'updates'] } },
  { name: 'execute_multi_stage_fix', description: 'Coordinate changes across multiple related stages using their primitive_ids.',                                                       parameters: { type: 'OBJECT', properties: { fixes: { type: 'ARRAY', items: { type: 'OBJECT', properties: { id: { type: 'STRING' }, stage: { type: 'STRING' }, updates: { type: 'OBJECT' } } } } }, required: ['fixes'] } },
  { name: 'sync_metadata',           description: "Ensure the project's DNA (title, tone, genre, etc.) is always up to date.",                                                         parameters: { type: 'OBJECT', properties: { metadata: { type: 'OBJECT' } }, required: ['metadata'] } },
  { name: 'add_primitives',          description: 'Adds new structural elements (primitives) to a production stage. Takes an array of primitives. If adding one, pass an array with one element.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING' }, primitives: { type: 'ARRAY', items: { type: 'OBJECT', properties: { title: { type: 'STRING' }, content: { type: 'STRING' }, primitiveType: { type: 'STRING', description: 'CRITICAL: MUST be provided (e.g., "character", "location", "scene", "beat")' } }, required: ['title', 'content', 'primitiveType'] } } }, required: ['stage', 'primitives'] } },
  { name: 'delete_primitives',       description: 'Removes multiple specific elements from production using their primitive_ids. Takes an array of ids. If deleting one, pass an array with one id.', parameters: { type: 'OBJECT', properties: { ids: { type: 'ARRAY', items: { type: 'STRING' } }, stage: { type: 'STRING' } }, required: ['ids', 'stage'] } },
  { name: 'restructure_stage',       description: 'Replaces all primitives in a stage with a new set. Use with caution.',                                                              parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING' }, primitives: { type: 'ARRAY', items: { type: 'OBJECT' } } },                                                      required: ['stage', 'primitives'] } },
  { name: 'update_stage_insight',    description: 'Provides a professional analysis (insight) of the current step state and readiness. Updates both the global project analysis and the local AI Insight primitive.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING', description: 'The stage ID to analyze' }, insight: { type: 'OBJECT', properties: { evaluation: { type: 'STRING', description: 'Professional narrative evaluation (markdown). Use this for the main analysis text.' }, isReady: { type: 'BOOLEAN', description: 'CRITICAL: Set to true if the stage passes quality gates and is ready for the next step.' }, issues: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Identified weaknesses, gaps, or contradictions.' }, recommendations: { type: 'ARRAY', items: { type: 'STRING' }, description: 'Actionable improvement suggestions.' }, suggestedPrompt: { type: 'STRING', description: 'A prompt the user can use to fix the identified issues.' }, score: { type: 'NUMBER', description: 'Quality score from 0 to 100.' } }, required: ['evaluation', 'isReady'] } }, required: ['stage', 'insight'] } },
  { name: 'update_agent_status',     description: 'Updates the clinical status of the Script Doctor.',                                                                                  parameters: { type: 'OBJECT', properties: { status: { type: 'STRING' }, thinking: { type: 'STRING' } },                                                                                   required: ['status'] } },
  { name: 'set_suggested_actions',   description: 'Sets the contextual action chips for the user.',                                                                                     parameters: { type: 'OBJECT', properties: { actions: { type: 'ARRAY', items: { type: 'STRING' } } },                                                                                     required: ['actions'] } },

  // ── Perception (advanced) ────────────────────────────────────────────────────
  { name: 'run_project_diagnostics', description: 'Performs a deep global coherence scan on the entire project. Checks prerequisites, narrative gaps, and contradictions across all stages.', parameters: { type: 'OBJECT', properties: {} } },

  // ── Workflow / Orchestration ─────────────────────────────────────────────────
  { name: 'trigger_stage_generation', description: 'Triggers AI generation for a specific workflow stage. Pass force=true to regenerate even if content already exists.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING', description: 'Target stage to generate' }, force: { type: 'BOOLEAN', description: 'Force regeneration even if content exists' } }, required: ['stage'] } },
  { name: 'approve_stage',           description: 'Formally approves a stage as complete, updates its state to good, and advances the project to the next stage.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING', description: 'Stage to approve' } }, required: ['stage'] } },

  // ── UI Navigation ────────────────────────────────────────────────────────────
  { name: 'navigate_to_stage',       description: 'Drives the UI to navigate to a specific stage so the user can see it while the agent explains.', parameters: { type: 'OBJECT', properties: { stage: { type: 'STRING', description: 'Stage ID to navigate to' } }, required: ['stage'] } },
  { name: 'focus_element',           description: 'Highlights a specific primitive element in the UI by its ID. Useful to point the user to a specific scene or beat.', parameters: { type: 'OBJECT', properties: { primitive_id: { type: 'STRING', description: 'The primitive ID to highlight' }, message: { type: 'STRING', description: 'Optional annotation message' } }, required: ['primitive_id'] } },
  { name: 'toggle_ui_panel',         description: 'Opens or closes a UI panel (e.g. chat, settings, sidebar). State can be "open", "close", or "toggle".', parameters: { type: 'OBJECT', properties: { panel: { type: 'STRING', description: 'Panel name' }, state: { type: 'STRING', description: '"open" | "close" | "toggle"' } }, required: ['panel'] } },

  // ── Safety / Versioning ──────────────────────────────────────────────────────
  { name: 'undo_last_action',        description: 'Reverts the last reversible mutation (update, add, or delete) performed by the agent. Safe to call when user requests rollback.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'request_user_approval',   description: 'Requests explicit user confirmation before executing a destructive or irreversible action.', parameters: { type: 'OBJECT', properties: { action: { type: 'STRING', description: 'Short name of the action to approve' }, description: { type: 'STRING', description: 'Full description of what will happen' }, risk_level: { type: 'STRING', description: '"low" | "medium" | "high"' } }, required: ['action', 'description'] } },

  // ── Platform ─────────────────────────────────────────────────────────────────
  { name: 'export_project_document', description: 'Generates and downloads the full project as a Markdown, JSON, or TXT document. Can export all stages or a specific stage.', parameters: { type: 'OBJECT', properties: { format: { type: 'STRING', description: '"markdown" | "json" | "txt"' }, stage: { type: 'STRING', description: 'Stage ID or "all"' } } } },
  { name: 'read_user_preferences',   description: 'Reads user preferences (theme, language, doctor severity, tone) from localStorage to adapt the analysis style.', parameters: { type: 'OBJECT', properties: {} } },
  { name: 'update_agent_memory',     description: "Persists the agent's scratchpad notes to the project for retrieval in future sessions.", parameters: { type: 'OBJECT', properties: { memory: { type: 'STRING', description: 'Agent notes or scratchpad content to persist' } }, required: ['memory'] } },
];
