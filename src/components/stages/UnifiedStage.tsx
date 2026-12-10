import { useDoctor, useProjectActions, useProjectData, useProjectUi } from '@/contexts/ProjectContext';
import type { StageDefinition } from '@/config/stageRegistry';
import { Spinner } from '../ui/Spinner';
import { StepLayout } from './StepLayout';
import { PrimitiveList } from './PrimitiveList';
import { PrimitiveAddButton } from './PrimitiveAddButton';

/** Any stage of the workflow, laid out from its registry definition. */
export function UnifiedStage({ definition }: { definition: StageDefinition }) {
  const { currentProject, isTyping, isStageLoading, hydrationState, stageContents } = useProjectData();
  const actions = useProjectActions();
  const { onApplyFix } = useDoctor();
  const { handleFocusMode } = useProjectUi();

  if (!currentProject) return null;

  const primitives = stageContents[definition.id] ?? [];
  if (isStageLoading && primitives.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center py-20 text-white/50">
        <Spinner size={28} />
      </div>
    );
  }

  // The stage's own AI summary is shown by the analysis card.
  const contentPrimitives = primitives.filter((primitive) => primitive.primitiveType !== 'ai_insight');
  const isGallery = definition.displayMode === 'gallery';
  const isCanvas = definition.displayMode === 'canvas';
  const isHydrating = hydrationState.isHydrating && hydrationState.hydratingStage === definition.id;

  const deepDevelop = (id: string) => {
    const type = primitives.find((primitive) => primitive.id === id)?.primitiveType;
    if (type === 'character') void actions.handleCharacterDeepDevelop(id);
    else if (type === 'location') void actions.handleLocationDeepDevelop(id);
  };

  return (
    <StepLayout
      stageId={definition.id}
      insight={currentProject.stageAnalyses?.[definition.id]}
      isGenerating={isTyping || isHydrating}
      onApplyFix={onApplyFix}
    >
      <PrimitiveList
        primitives={contentPrimitives}
        stage={definition.id}
        definition={definition}
        isGenerating={isTyping || isHydrating}
        onUpdate={actions.handlePrimitiveUpdate}
        onDelete={actions.handlePrimitiveDelete}
        onAiMagic={actions.handleAiMagic}
        onDeepDevelop={isGallery ? deepDevelop : undefined}
        onFocus={isCanvas ? handleFocusMode : undefined}
        onGenerateCinematicImage={actions.onGenerateCinematicImage}
        onValidateCinematicImage={actions.onValidateCinematicImage}
        onDeleteCinematicImage={actions.onDeleteCinematicImage}
      />
      {(isGallery || isCanvas) && (
        <PrimitiveAddButton stage={definition.id} definition={definition} onAdd={actions.handlePrimitiveAdd} />
      )}
    </StepLayout>
  );
}
