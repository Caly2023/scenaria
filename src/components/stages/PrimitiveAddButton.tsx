import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { WorkflowStage } from '../../types';
import { StageDefinition } from '../../config/stageRegistry';

interface PrimitiveAddButtonProps {
  stage: WorkflowStage;
  definition: StageDefinition;
  onAdd: (stage: WorkflowStage, data: Record<string, unknown>) => Promise<void>;
  contentCount: number;
}

type NewItem = { primitiveType?: 'character' | 'location'; titleKey: string; labelKey: string };

export function PrimitiveAddButton({ stage, definition, onAdd, contentCount }: PrimitiveAddButtonProps) {
  const { t } = useTranslation();

  // The Story Bible holds characters and locations: one button for each, so the
  // new item gets its type (which "Développer en profondeur" relies on).
  const items: NewItem[] =
    definition.displayMode === 'gallery'
      ? [
          { primitiveType: 'character', titleKey: 'common.newCharacter', labelKey: 'common.addNewCharacter' },
          { primitiveType: 'location', titleKey: 'common.newLocation', labelKey: 'common.addNewLocation' },
        ]
      : [{ titleKey: 'common.newSequenceLabel', labelKey: 'common.addNewSequence' }];

  const add = (item: NewItem) => {
    const title = t(item.titleKey);
    onAdd(stage, {
      title,
      content: '',
      order: contentCount + 1,
      // Characters and locations are stored with name/description fields.
      ...(item.primitiveType && { primitiveType: item.primitiveType, name: title, description: '' }),
    });
  };

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      {items.map((item) => (
        <button
          key={item.labelKey}
          type="button"
          onClick={() => add(item)}
          className="flex h-[52px] items-center sm:flex-1 justify-center gap-2 rounded-2xl border-none bg-white/[0.06] text-base font-medium text-white transition-colors active:bg-white/[0.12] md:hover:bg-white/10"
        >
          <Plus className="h-5 w-5" />
          {t(item.labelKey)}
        </button>
      ))}
    </div>
  );
}
