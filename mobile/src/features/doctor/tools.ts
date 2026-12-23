import { collection, doc, serverTimestamp, updateDoc, writeBatch } from '@react-native-firebase/firestore';
import { STAGES, isStageName, type Question, type StageName, type ToolCall } from '@shared/api';
import { TITLE_MAX } from '@shared/newProject';
import { db } from '@/lib/firebase';
import { settleWrite } from '@/lib/writes';
import { stageCollection } from '../projects/data';
import { nextOrder } from '../projects/model';
import { METADATA_FIELDS } from './change';
import { loadProjectSnapshot } from './context';

/**
 * The Script Doctor's tools in the mobile app. Reading, editing blocks and
 * the project's metadata (with the user's approval), and the UI tools work as
 * on the website. Generation, stage approval and exports stay on the website:
 * the model is told so and passes it on.
 */

/** Changes to the project: the user approves each one first. */
export const SENSITIVE_TOOLS: ReadonlySet<string> = new Set(['update_primitives', 'add_primitives', 'delete_primitives', 'sync_metadata']);

const WEBSITE_ONLY =
  "Cette action n'est pas disponible dans l'app mobile. Dis à l'utilisateur qu'il peut la faire depuis le site Scenaria, puis continue sans elle.";

export interface ToolContext {
  projectId: string;
  /** UI tools: what the assistant shows under its answer. */
  onQuestions: (questions: Question[]) => void;
  onSuggestedActions: (actions: string[]) => void;
  /** A stage worth opening: offered as a button, the user stays where they are. */
  onShowStage: (stage: StageName) => void;
}

type Result = Record<string, unknown> & { success: boolean };

const str = (value: unknown, max = 100_000) => (typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value)).slice(0, max);

/**
 * The fields a block may hold (firestore.rules: strings and a numeric order).
 * The website reads characters and places (Story Bible) from `name` and
 * `description` first: both copies change together, as it does itself.
 */
function blockFields(stage: StageName, fields: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (fields.title !== undefined) out.title = str(fields.title, 500);
  if (fields.content !== undefined) out.content = str(fields.content);
  if (fields.primitiveType !== undefined) out.primitiveType = str(fields.primitiveType, 64);
  if (stage === 'Story Bible') {
    if (out.title !== undefined) out.name = out.title;
    if (out.content !== undefined) out.description = out.content;
  }
  return out;
}

function stageArg(args: Record<string, unknown>, key = 'stage'): StageName | null {
  const value = args[key];
  return isStageName(value) ? value : null;
}

export async function executeTool(call: ToolCall, ctx: ToolContext): Promise<Result> {
  const args = call.args ?? {};
  try {
    switch (call.name) {
      case 'fetch_project_state': {
        const snapshot = await loadProjectSnapshot(ctx.projectId);
        return {
          success: true,
          data: STAGES.map(({ id }) => ({
            stage: id,
            count: snapshot.stages[id].length,
            ids: snapshot.stages[id].map((p) => ({ primitive_id: p.id, title: p.title })),
          })),
        };
      }
      case 'get_stage_structure':
      case 'research_context': {
        const stage = stageArg(args, call.name === 'get_stage_structure' ? 'stage_id' : 'stageName');
        if (!stage) return { success: false, error: 'Étape inconnue.' };
        const snapshot = await loadProjectSnapshot(ctx.projectId);
        return {
          success: true,
          data: snapshot.stages[stage].map((p) => ({ primitive_id: p.id, title: p.title, content: p.content, order_index: p.order, primitiveType: p.primitiveType })),
        };
      }
      case 'fetch_character_details': {
        const snapshot = await loadProjectSnapshot(ctx.projectId);
        const character = snapshot.stages['Story Bible'].find((p) => p.id === args.characterId);
        return character ? { success: true, data: character } : { success: false, error: 'Personnage introuvable.' };
      }
      case 'search_project_content': {
        const needle = str(args.query, 500).toLowerCase();
        const snapshot = await loadProjectSnapshot(ctx.projectId);
        const hits = STAGES.flatMap(({ id }) =>
          snapshot.stages[id]
            .filter((p) => `${p.title}\n${p.content}`.toLowerCase().includes(needle))
            .map((p) => ({ stage: id, primitive_id: p.id, title: p.title, excerpt: p.content.slice(0, 300) })),
        );
        return { success: true, data: hits.slice(0, 50) };
      }
      case 'update_primitives': {
        const stage = stageArg(args);
        if (!stage) return { success: false, error: 'Étape inconnue.' };
        const updates = (Array.isArray(args.updates) ? args.updates : []) as { id?: string; fields?: Record<string, unknown> }[];
        const batch = writeBatch(db);
        const ids: string[] = [];
        for (const { id, fields } of updates) {
          if (!id || !fields) continue;
          batch.update(doc(db, 'projects', ctx.projectId, stageCollection(stage), id), { ...blockFields(stage, fields), updatedAt: serverTimestamp() });
          ids.push(id);
        }
        await settleWrite(batch.commit());
        return { success: true, primitive_ids: ids };
      }
      case 'add_primitives': {
        const stage = stageArg(args);
        if (!stage) return { success: false, error: 'Étape inconnue.' };
        const snapshot = await loadProjectSnapshot(ctx.projectId);
        const first = nextOrder(snapshot.stages[stage]);
        const items = (Array.isArray(args.primitives) ? args.primitives : []) as Record<string, unknown>[];
        const batch = writeBatch(db);
        const ids: string[] = [];
        items.forEach((item, i) => {
          const ref = doc(collection(db, 'projects', ctx.projectId, stageCollection(stage)));
          batch.set(ref, {
            title: '',
            content: '',
            primitiveType: '',
            ...blockFields(stage, item),
            order: first + i,
            projectId: ctx.projectId,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          ids.push(ref.id);
        });
        await settleWrite(batch.commit());
        return { success: true, primitive_ids: ids };
      }
      case 'delete_primitives': {
        const stage = stageArg(args);
        if (!stage) return { success: false, error: 'Étape inconnue.' };
        const ids = (Array.isArray(args.ids) ? args.ids : []).filter((id): id is string => typeof id === 'string');
        const batch = writeBatch(db);
        ids.forEach((id) => batch.delete(doc(db, 'projects', ctx.projectId, stageCollection(stage), id)));
        await settleWrite(batch.commit());
        return { success: true, deleted: ids };
      }
      case 'sync_metadata': {
        const metadata = (args.metadata ?? {}) as Record<string, unknown>;
        const updates: Record<string, unknown> = {};
        for (const key of METADATA_FIELDS) {
          const value = metadata[key];
          if (value === undefined || value === null) continue;
          updates[`metadata.${key}`] = Array.isArray(value) ? value.map((v) => str(v, 100)) : str(value, key === 'title' ? TITLE_MAX : 100_000);
        }
        if (Object.keys(updates).length === 0) return { success: false, error: 'Aucun champ à mettre à jour.' };
        await settleWrite(updateDoc(doc(db, 'projects', ctx.projectId), { ...updates, updatedAt: serverTimestamp() }));
        return { success: true };
      }
      case 'ask_questions': {
        const questions = (Array.isArray(args.questions) ? args.questions : []) as Question[];
        ctx.onQuestions(questions);
        return {
          success: true,
          shown: questions.length,
          note: 'Questionnaire affiché. Termine par une courte introduction, sans répéter les questions, puis attends les réponses.',
        };
      }
      case 'set_suggested_actions':
        ctx.onSuggestedActions((Array.isArray(args.actions) ? args.actions : []).map((a) => str(a, 200)).slice(0, 3));
        return { success: true };
      case 'navigate_to_stage': {
        const stage = stageArg(args);
        if (stage) ctx.onShowStage(stage);
        return { success: Boolean(stage) };
      }
      case 'update_agent_status':
        return { success: true };
      default:
        return { success: false, error: WEBSITE_ONLY };
    }
  } catch (error) {
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}
