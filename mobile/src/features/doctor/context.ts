import { collection, doc, getDoc, getDocs, orderBy, query } from '@react-native-firebase/firestore';
import { STAGES, type StageName } from '@shared/api';
import { db } from '@/lib/firebase';
import { toPrimitive, type Primitive } from '../projects/data';

export interface ProjectSnapshot {
  id: string;
  metadata: Record<string, unknown>;
  stages: Record<StageName, Primitive[]>;
}

/** The project and every stage's blocks, from the device cache when offline. */
export async function loadProjectSnapshot(projectId: string): Promise<ProjectSnapshot> {
  const project = await getDoc(doc(db, 'projects', projectId));
  const entries = await Promise.all(
    STAGES.map(async (stage) => {
      const snapshot = await getDocs(query(collection(db, 'projects', projectId, stage.collection), orderBy('order')));
      return [stage.id, snapshot.docs.map((d) => toPrimitive(d.id, d.data()))] as const;
    }),
  );
  return {
    id: projectId,
    metadata: ((project.data() ?? {}).metadata ?? {}) as Record<string, unknown>,
    stages: Object.fromEntries(entries) as Record<StageName, Primitive[]>,
  };
}

/** The server accepts at most 400 000 characters of context. */
const MAX_CONTEXT = 380_000;
/** Blocks of the active stage are given in full; the others are summarised. */
const PREVIEW = 400;

const field = (metadata: Record<string, unknown>, key: string) => (typeof metadata[key] === 'string' ? (metadata[key] as string) : '');

/**
 * The project as the Script Doctor reads it: its DNA, then every stage with
 * the primitive_id of each block (the model needs exact IDs to change
 * anything). Sent as data in the first user turn by the server.
 */
export function formatDoctorContext(snapshot: ProjectSnapshot, activeStage: StageName): string {
  const m = snapshot.metadata;
  const head = [
    '[PROJET]',
    `Titre : ${field(m, 'title')}`,
    `Format : ${field(m, 'format')}`,
    `Genre : ${field(m, 'genre')}`,
    `Ton : ${field(m, 'tone')}`,
    `Durée visée : ${field(m, 'targetDuration')}`,
    `Logline : ${field(m, 'logline')}`,
    '',
    `[ÉTAPE ACTIVE] ${activeStage}`,
    '',
    '[CARTE DES IDS ET CONTENU]',
  ].join('\n');

  const sections = STAGES.map(({ id }) => {
    const blocks = snapshot.stages[id] ?? [];
    if (blocks.length === 0) return `## ${id}\n(vide)`;
    const lines = blocks.map((b) => {
      const content = id === activeStage ? b.content : b.content.slice(0, PREVIEW) + (b.content.length > PREVIEW ? '…' : '');
      return `- primitive_id: ${b.id} | type: ${b.primitiveType || '?'} | titre: ${b.title}\n${content}`;
    });
    return `## ${id}\n${lines.join('\n\n')}`;
  });

  const text = `${head}\n${sections.join('\n\n')}`;
  return text.length > MAX_CONTEXT ? `${text.slice(0, MAX_CONTEXT)}\n[…contexte tronqué]` : text;
}
