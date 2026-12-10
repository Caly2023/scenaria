import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ContentPrimitive, WorkflowStage } from '@/types';
import type { StageDefinition } from '@/config/stageRegistry';
import { Primitive } from '../primitive/Primitive';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { ImageSequenceSheet } from './images/ImageSequenceSheet';

interface PrimitiveListProps {
  primitives: ContentPrimitive[];
  stage: WorkflowStage;
  definition: StageDefinition;
  isGenerating: boolean;
  onUpdate: (stage: WorkflowStage, id: string, updates: Record<string, unknown>) => Promise<void>;
  onDelete: (stage: WorkflowStage, id: string) => Promise<void>;
  onAiMagic?: (id: string) => Promise<void>;
  onDeepDevelop?: (id: string) => void;
  onFocus?: (id: string) => void;
  onGenerateCinematicImage: (primitiveId: string, prompt: string, referenceImages: string[]) => Promise<string>;
  onValidateCinematicImage: (primitiveId: string, imageUrl: string, index: number) => Promise<void>;
  onDeleteCinematicImage: (primitiveId: string, index: number) => Promise<void>;
}

const imagesOf = (primitive: ContentPrimitive): string[] => {
  const views = primitive.metadata?.views as Record<string, string> | undefined;
  return (views ? Object.values(views) : (primitive.metadata?.images as string[] | undefined) ?? []).filter(Boolean);
};

/** The blocks of a stage, with one images sheet and one delete confirmation for all of them. */
export function PrimitiveList({
  primitives,
  stage,
  definition,
  isGenerating,
  onUpdate,
  onDelete,
  onAiMagic,
  onDeepDevelop,
  onFocus,
  onGenerateCinematicImage,
  onValidateCinematicImage,
  onDeleteCinematicImage,
}: PrimitiveListProps) {
  const { t } = useTranslation();
  const isGallery = definition.displayMode === 'gallery';
  const isCanvas = definition.displayMode === 'canvas';
  const [imagesFor, setImagesFor] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<ContentPrimitive | null>(null);
  // Looked up on each render: the sheet follows the saved images.
  const imagesPrimitive = primitives.find((primitive) => primitive.id === imagesFor) ?? null;

  return (
    <div className="space-y-10 md:space-y-8">
      {primitives.map((primitive, index) => (
        <Primitive
          key={primitive.id}
          id={primitive.id}
          title={primitive.title}
          eyebrow={isCanvas ? `${t('common.sequence')} ${index + 1}` : undefined}
          content={primitive.content}
          variant={isGallery ? 'gallery' : 'content'}
          onContentChange={(content) => onUpdate(stage, primitive.id, { content })}
          onTitleChange={(title) => onUpdate(stage, primitive.id, isGallery ? { title, name: title } : { title })}
          onDelete={isGallery || isCanvas ? () => setToDelete(primitive) : undefined}
          onAiRefine={onAiMagic ? () => onAiMagic(primitive.id) : undefined}
          onDeepDevelop={onDeepDevelop ? () => onDeepDevelop(primitive.id) : undefined}
          onFocus={onFocus ? () => onFocus(primitive.id) : undefined}
          onOpenImages={isGallery ? () => setImagesFor(primitive.id) : undefined}
          images={isGallery ? imagesOf(primitive) : undefined}
          referencePrompts={primitive.referencePrompts}
          isGenerating={isGenerating}
        />
      ))}

      <ImageSequenceSheet
        primitive={imagesPrimitive}
        onClose={() => setImagesFor(null)}
        onGenerate={(prompt, references) => onGenerateCinematicImage(imagesFor!, prompt, references)}
        onValidate={(url, index) => onValidateCinematicImage(imagesFor!, url, index)}
        onDelete={(index) => onDeleteCinematicImage(imagesFor!, index)}
      />

      <ConfirmDialog
        isOpen={!!toDelete}
        onClose={() => setToDelete(null)}
        onConfirm={() => onDelete(stage, toDelete!.id)}
        title={t('primitive.deleteTitle', { title: toDelete?.title || t('common.untitled') })}
        description={t('primitive.deleteBody')}
        confirmLabel={t('common.delete')}
        variant="danger"
      />
    </div>
  );
}
