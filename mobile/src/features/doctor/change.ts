import { isStageName, type StageName, type ToolCall } from '@shared/api';
import type { Primitive } from '../projects/model';

/** What the Doctor wants to change, in terms the user can judge (pure, tested). */

/** The project's own fields the assistant may change (the server's MetadataPatchSchema), in reading order. */
export const METADATA_FIELDS = ['title', 'format', 'genre', 'tone', 'logline', 'synopsis', 'targetDuration', 'languages', 'productionNotes'] as const;

export interface Change {
  /** Which sentence asks for it (`doctor.confirm.*`). */
  kind: 'update_primitives' | 'add_primitives' | 'delete_primitives' | 'sync_metadata' | 'other';
  stage: StageName | null;
  items: {
    /** The block's title, « old → new » when it changes. */
    name: string;
    /** Instead of a block, one of the project's own fields. */
    field?: (typeof METADATA_FIELDS)[number];
    /** The text it will have; '' when only the name says it all. */
    text: string;
  }[];
}

const str = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const list = (value: unknown) => (Array.isArray(value) ? value : []);
const record = (value: unknown) => (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;

/** `blocks` are the stage's present ones: the call only holds their ids. */
export function describeChange(call: ToolCall, blocks: Primitive[]): Change {
  const args = call.args ?? {};
  const stage = isStageName(args.stage) ? args.stage : null;
  const titleOf = (id: unknown) => blocks.find((block) => block.id === id)?.title ?? '';

  switch (call.name) {
    case 'update_primitives':
      return {
        kind: call.name,
        stage,
        items: list(args.updates).map((update) => {
          const { id, fields } = record(update);
          const { title, content } = record(fields);
          const [before, after] = [titleOf(id), str(title)];
          return { name: before && after && before !== after ? `${before} → ${after}` : after || before, text: str(content) };
        }),
      };
    case 'add_primitives':
      return { kind: call.name, stage, items: list(args.primitives).map((block) => ({ name: str(record(block).title), text: str(record(block).content) })) };
    case 'delete_primitives':
      return { kind: call.name, stage, items: list(args.ids).map((id) => ({ name: titleOf(id), text: '' })) };
    case 'sync_metadata': {
      const metadata = record(args.metadata);
      return {
        kind: call.name,
        stage: null,
        items: METADATA_FIELDS.flatMap((field) => {
          const value = metadata[field];
          return value === undefined || value === null ? [] : [{ name: '', field, text: Array.isArray(value) ? value.join(', ') : str(value) }];
        }),
      };
    }
    default:
      return { kind: 'other', stage, items: [] };
  }
}
