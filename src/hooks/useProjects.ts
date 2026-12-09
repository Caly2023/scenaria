import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import type { ContentPrimitive, HydrationState, Project, ProjectFormat, ExtractedData, SyncStatus, ToastFn, WorkflowStage } from '../types';
import { buildProjectContext } from '../services/orchestration';
import { updateProject, updateProjectMetadata } from '../services/firebase/repo';
import { errorMessage } from '../utils/actionUtils';
import { useProjectQueries } from './useProjectQueries';
import { useProjectSync } from './useProjectSync';
import { useProjectOperations } from './useProjectOperations';
import { useAppCallbacks } from './useAppCallbacks';
import { useBusy } from './useBusy';
import { useEvent } from './useEvent';
import { useAutoHydration } from './useAutoHydration';
import { useStageLifecycle } from './useStageLifecycle';
import { useCharacterActions, type GenerateViewsOptions } from './actions/useCharacterActions';
import { useLocationActions } from './actions/useLocationActions';
import { useSequenceActions } from './actions/useSequenceActions';
import type { ActionDeps } from './actions/types';

/** Read state of the open project (ProjectDataContext). Changes with the data. */
export interface ProjectData {
  projects: Project[];
  currentProject: Project | null;
  activeStage: WorkflowStage;
  stageContents: Record<WorkflowStage, ContentPrimitive[]>;
  isProjectLoading: boolean;
  isStageLoading: boolean;
  isProjectNotFound: boolean;
  /** True while any AI or write flow runs (busy keys, data.md D-07). */
  isTyping: boolean;
  isRegenerating: boolean;
  syncStatus: SyncStatus;
  hydrationState: HydrationState;
}

/** Every project action (ProjectActionsContext). Identities never change. */
export interface ProjectActions {
  handleProjectSelect: (id: string, project?: Project) => void;
  handleProjectExit: () => void;
  handleProjectCreate: (initialIdea: string, format?: ProjectFormat, extractedData?: ExtractedData) => Promise<void>;
  handleProjectDelete: (id: string) => Promise<void>;
  handleStageChange: (stage: WorkflowStage) => void;
  handleMetadataUpdate: (metadata: Partial<Project['metadata']>) => Promise<void>;
  handleFieldsUpdate: (updates: Record<string, unknown>) => Promise<void>;
  handleSubcollectionUpdate: (coll: string, id: string, data: string | Record<string, unknown>) => void;
  handleRegenerate: (stage: WorkflowStage) => Promise<void>;
  handleStageValidate: (stage: WorkflowStage) => Promise<void>;
  handleStageAnalyze: (stage: WorkflowStage) => Promise<void>;
  triggerStageGeneration: (stage: WorkflowStage) => Promise<void>;
  handlePrimitiveAdd: (stage: WorkflowStage, data: Partial<ContentPrimitive>) => Promise<void>;
  handlePrimitiveUpdate: (stage: WorkflowStage, id: string, updates: Partial<ContentPrimitive>) => Promise<void>;
  handlePrimitiveDelete: (stage: WorkflowStage, id: string) => Promise<void>;
  handleSequenceUpdate: (id: string, updates: Partial<ContentPrimitive>) => void;
  handleAiMagic: (id: string) => Promise<void>;
  handleGenerateViews: (id: string, options?: GenerateViewsOptions) => Promise<void>;
  handleCharacterDeepDevelop: (id: string) => Promise<void>;
  handleLocationDeepDevelop: (id: string) => Promise<void>;
  onGenerateCinematicImage: (primitiveId: string, prompt: string, referenceImages: string[]) => Promise<string>;
  onValidateCinematicImage: (primitiveId: string, imageUrl: string, index: number) => Promise<void>;
  onDeleteCinematicImage: (primitiveId: string, index: number) => Promise<void>;
}

/** Transient UI state owned by the project layer (part of ProjectUiContext). */
export interface ProjectUiState {
  isDeleting: boolean;
  projectToDelete: string | null;
  setProjectToDelete: (id: string | null) => void;
  refiningBlockId: string | null;
  setRefiningBlockId: (id: string | null) => void;
  lastUpdatedPrimitiveId: string | null;
  setLastUpdatedPrimitiveId: (id: string | null) => void;
}

/**
 * The project layer: reads (useProjectQueries), debounced edits (useProjectSync), writes and AI actions.
 * Returns the data, the stable actions and the UI state separately, so ProjectProvider can put them in
 * separate contexts.
 */
export function useProjects(user: User | null, addToast: ToastFn) {
  const busy = useBusy();
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);
  const [refiningBlockId, setRefiningBlockId] = useState<string | null>(null);
  const [lastUpdatedPrimitiveId, setLastUpdatedPrimitiveId] = useState<string | null>(null);

  const queries = useProjectQueries(user, addToast);
  const { currentProject, currentProjectId, stageContents, activeStage } = queries;
  const projectId = currentProject?.id ?? null;

  const sync = useProjectSync(currentProjectId, addToast);

  const getProjectContext = useEvent(() =>
    currentProject
      ? buildProjectContext(currentProject.id, currentProject.metadata, stageContents, currentProject.stageAnalyses || {})
      : null,
  );

  const handleStageAnalyze = useEvent(async (stage: WorkflowStage) => {
    if (!currentProject) return;
    const content = stageContents[stage] ?? [];
    if (content.length === 0) return; // nothing to analyse yet
    const setBusy = busy.flag(`analyze:${stage}`);
    setBusy(true);
    try {
      const { interpretIntent, dispatchToAgent, persistAgentOutput } = await import('../services/orchestration');
      const context = getProjectContext();
      if (!context) return;
      const output = await dispatchToAgent(interpretIntent('analyze', stage), context, content);
      await persistAgentOutput(currentProject.id, stage, output, { replaceAll: false });
    } catch (error) {
      addToast(errorMessage(error), 'error');
    } finally {
      setBusy(false);
    }
  });

  // Auto-generation of empty stages and the stage lifecycle belong to the AI layer; they get the real
  // hydration state (its resetHydration is what « Régénérer » needs, data.md D-04).
  const hydration = useAutoHydration({
    activeStage,
    currentProject,
    stageContents,
    addToast,
    isStageLoading: queries.isStageLoading,
    onStageAnalyze: handleStageAnalyze,
  });
  // useAutoHydration returns a new object on every render: keep one per actual state.
  const { isHydrating, hydratingStage, hydratingLabel, resetHydration } = hydration;
  const hydrationState = useMemo<HydrationState>(
    () => ({ isHydrating, hydratingStage, hydratingLabel, resetHydration }),
    [isHydrating, hydratingStage, hydratingLabel, resetHydration],
  );

  const lifecycle = useStageLifecycle({
    currentProject,
    setIsTyping: busy.flag('stage'),
    setSyncStatus: noop,
    setIsHeavyThinking: noop,
    setIsRegenerating,
    isRegenerating,
    addToast,
    handleStageChange: queries.handleStageChange,
    getProjectContext,
    hydrationState,
  });

  const operations = useProjectOperations({
    user,
    projects: queries.projects,
    currentProject,
    addToast,
    setBusy: busy.flag('project:create'),
    handleProjectSelect: queries.handleProjectSelect,
    handleProjectExit: queries.handleProjectExit,
  });

  const deps: ActionDeps = { projectId, stageContents, addToast, busy, setRefiningBlockId, trackWrite: sync.trackWrite };
  const characterActions = useCharacterActions(deps);
  const locationActions = useLocationActions(deps);
  const sequenceActions = useSequenceActions({ ...deps, handleSubcollectionUpdate: sync.handleSubcollectionUpdate });
  const callbacks = useAppCallbacks({
    projectId,
    stageContents,
    addToast,
    handleSubcollectionUpdate: sync.handleSubcollectionUpdate,
    trackWrite: sync.trackWrite,
  });

  const handleProjectDelete = useEvent(async (id: string) => {
    setIsDeleting(true);
    try {
      await operations.handleProjectDelete(id);
      setProjectToDelete(null);
    } catch {
      // Already shown; the dialog stays open.
    } finally {
      setIsDeleting(false);
    }
  });

  /** Writes the given project fields; dotted paths (`metadata.title`) only touch that field. */
  const handleFieldsUpdate = useEvent(async (updates: Record<string, unknown>) => {
    if (!projectId) return;
    try {
      await sync.trackWrite(updateProject({ id: projectId, updates }));
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  /** Writes each given metadata field as `metadata.<key>`, so concurrent edits of other fields are kept (D-10). */
  const handleMetadataUpdate = useEvent(async (metadata: Partial<Project['metadata']>) => {
    if (!projectId) return;
    const cleaned = Object.fromEntries(Object.entries(metadata).filter(([, v]) => v !== undefined && v !== null));
    if (Object.keys(cleaned).length === 0) return;
    try {
      await sync.trackWrite(updateProjectMetadata({ id: projectId, metadata: cleaned }));
    } catch (error) {
      addToast(errorMessage(error), 'error');
    }
  });

  const handleRegenerate = useEvent((stage: WorkflowStage) => lifecycle.handleRegenerate(stage));
  const handleStageValidate = useEvent((stage: WorkflowStage) => lifecycle.handleStageValidate(stage));
  const triggerStageGeneration = useEvent((stage: WorkflowStage) => lifecycle.triggerStageGeneration(stage));

  const actions = useMemo<ProjectActions>(
    () => ({
      handleProjectSelect: queries.handleProjectSelect,
      handleProjectExit: queries.handleProjectExit,
      handleStageChange: queries.handleStageChange,
      handleProjectCreate: operations.handleProjectCreate,
      handleProjectDelete,
      handleMetadataUpdate,
      handleFieldsUpdate,
      handleSubcollectionUpdate: sync.handleSubcollectionUpdate,
      handleRegenerate,
      handleStageValidate,
      handleStageAnalyze,
      triggerStageGeneration,
      ...callbacks,
      ...sequenceActions,
      ...characterActions,
      ...locationActions,
    }),
    // Every member is a useEvent callback (stable): built once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const data = useMemo<ProjectData>(
    () => ({
      projects: queries.projects,
      currentProject,
      activeStage,
      stageContents,
      isProjectLoading: queries.isProjectLoading,
      isStageLoading: queries.isStageLoading,
      isProjectNotFound: queries.isProjectNotFound,
      isTyping: busy.isBusy,
      isRegenerating,
      syncStatus: sync.syncStatus,
      hydrationState,
    }),
    [
      queries.projects,
      currentProject,
      activeStage,
      stageContents,
      queries.isProjectLoading,
      queries.isStageLoading,
      queries.isProjectNotFound,
      busy.isBusy,
      isRegenerating,
      sync.syncStatus,
      hydrationState,
    ],
  );

  const ui = useMemo<ProjectUiState>(
    () => ({
      isDeleting,
      projectToDelete,
      setProjectToDelete,
      refiningBlockId,
      setRefiningBlockId,
      lastUpdatedPrimitiveId,
      setLastUpdatedPrimitiveId,
    }),
    [isDeleting, projectToDelete, refiningBlockId, lastUpdatedPrimitiveId],
  );

  return { data, actions, ui, getProjectContext };
}

const noop = () => {};
