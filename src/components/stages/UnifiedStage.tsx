import { useProject } from '@/contexts/ProjectContext';
import type { StageDefinition } from '@/config/stageRegistry';
import { Spinner } from '../ui/Spinner';
import { StepLayout } from './StepLayout';
import { PrimitiveList } from './PrimitiveList';
import { PrimitiveAddButton } from './PrimitiveAddButton';

/** Any stage of the workflow, laid out from its registry definition. */
export function UnifiedStage({ definition }: { definition: StageDefinition }) {
  const project = useProject();
  const { currentProject, isTyping, isStageLoading, hydrationState } = project;

  if (!currentProject) return null;

  const primitives = project.stageContents[definition.id] ?? [];
  if (isStageLoading && primitives.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center py-20 text-white/50">
        <Spinner size={28} />
      </div>
    );
  }

  // Order 0 is the stage's own summary, shown by the analysis.
  const contentPrimitives = primitives.filter((primitive) => primitive.order !== 0);
  const isGallery = definition.displayMode === 'gallery';
  const isCanvas = definition.displayMode === 'canvas';
  const isHydrating = hydrationState.isHydrating && hydrationState.hydratingStage === definition.id;

  const deepDevelop = (id: string) => {
    const type = primitives.find((primitive) => primitive.id === id)?.primitiveType;
    if (type === 'character') project.handleCharacterDeepDevelop(id);
    else if (type === 'location') project.handleLocationDeepDevelop(id);
  };

  return (
    <StepLayout
      stageId={definition.id}
      insight={currentProject.stageAnalyses?.[definition.id]}
      isGenerating={isTyping || isHydrating}
      onApplyFix={project.onApplyFix}
    >
      <PrimitiveList
        primitives={contentPrimitives}
        stage={definition.id}
        definition={definition}
        isGenerating={isTyping || isHydrating}
        onUpdate={project.handlePrimitiveUpdate}
        onDelete={project.handlePrimitiveDelete}
        onAiMagic={project.handleAiMagic}
        onDeepDevelop={isGallery ? deepDevelop : undefined}
        onFocus={isCanvas ? project.handleFocusMode : undefined}
        onGenerateCinematicImage={project.onGenerateCinematicImage}
        onValidateCinematicImage={project.onValidateCinematicImage}
        onDeleteCinematicImage={project.onDeleteCinematicImage}
      />
      {(isGallery || isCanvas) && (
        <PrimitiveAddButton stage={definition.id} definition={definition} onAdd={project.handlePrimitiveAdd} contentCount={contentPrimitives.length} />
      )}
    </StepLayout>
  );
}
