import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { ProjectMetadata } from '@/types';
import { useProjectActions, useProjectData } from '@/contexts/ProjectContext';
import { Sheet } from '../ui/Sheet';
import { ListGroup, ListRow } from '../ui/ListGroup';
import { FieldEditorSheet, type EditableField } from '../ui/FieldEditorSheet';
import { FORMAT_OPTIONS } from '../home/discovery/SynthesisReview';

interface ProjectDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onDelete: () => void;
}

type FieldName = 'title' | 'logline' | 'synopsis' | 'productionNotes' | 'format' | 'genre' | 'tone' | 'targetDuration' | 'languages';

const STORY: FieldName[] = ['title', 'logline', 'synopsis', 'productionNotes'];
const DETAILS: FieldName[] = ['format', 'genre', 'tone', 'targetDuration', 'languages'];
const MULTILINE = new Set<FieldName>(['logline', 'synopsis', 'productionNotes']);

/** The project's details: one row per field, each edited on its own and saved at once. */
export function ProjectDrawer({ isOpen, onClose, onDelete }: ProjectDrawerProps) {
  const { t } = useTranslation();
  const { currentProject } = useProjectData();
  const { handleMetadataUpdate } = useProjectActions();
  const [editing, setEditing] = useState<FieldName | null>(null);
  const metadata: Partial<ProjectMetadata> = currentProject?.metadata ?? {};

  const read = (name: FieldName) => (name === 'languages' ? (metadata.languages ?? []).join(', ') : String(metadata[name] ?? ''));
  const display = (name: FieldName) => {
    const value = read(name);
    if (name === 'format' && (FORMAT_OPTIONS as readonly string[]).includes(value)) return t(`formats.${value}`);
    return value || t('settings.notSet');
  };

  const field: EditableField | null = editing && {
    id: editing,
    label: t(`project.fields.${editing}`),
    value: read(editing),
    multiline: MULTILINE.has(editing),
    required: editing === 'title',
    maxLength: editing === 'title' ? 100 : undefined,
    options: editing === 'format' ? FORMAT_OPTIONS.map((value) => ({ value, label: t(`formats.${value}`) })) : undefined,
  };

  const save = async (id: string, value: string) => {
    const name = id as FieldName;
    const update: Partial<ProjectMetadata> =
      name === 'languages'
        ? { languages: [...new Set(value.split(',').map((item) => item.trim()).filter(Boolean))] }
        : { [name]: value };
    await handleMetadataUpdate(update);
  };

  const rows = (names: FieldName[]) => (
    <ListGroup>
      {names.map((name) => (
        <ListRow key={name} title={t(`project.fields.${name}`)} subtitle={display(name)} onClick={() => setEditing(name)} />
      ))}
    </ListGroup>
  );

  return (
    <>
      <Sheet isOpen={isOpen} onClose={onClose} title={t('common.projectSettings')}>
        <div className="space-y-6">
          {rows(STORY)}
          {rows(DETAILS)}
          <ListGroup>
            <ListRow
              icon={Trash2}
              title={t('common.deleteProject')}
              danger
              chevron={false}
              onClick={() => {
                // The confirmation takes over from here.
                onClose();
                onDelete();
              }}
            />
          </ListGroup>
        </div>
      </Sheet>
      <FieldEditorSheet field={field} onClose={() => setEditing(null)} onSave={save} />
    </>
  );
}
