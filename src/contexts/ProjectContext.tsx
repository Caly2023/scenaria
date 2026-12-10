import type { FlowWaiting } from '@/services/ai/client';
import { createContext, useContext, useMemo, useState, type Context, type ReactNode } from 'react';
import type { User } from 'firebase/auth';
import type { ToastFn, WorkflowStage } from '../types';
import type { ScriptDoctorMessage, ToolCall } from '../types/scriptDoctor';
import type { TelemetryStatus } from '../services/telemetryService';
import { useProjects, type ProjectActions, type ProjectData, type ProjectUiState } from '../hooks/useProjects';
import { useScriptDoctor } from '../hooks/useScriptDoctor';
import { useTelemetry } from '../hooks/useTelemetry';
import { useEvent } from '../hooks/useEvent';

export type { ProjectActions, ProjectData } from '../hooks/useProjects';

/** Script Doctor state and actions (re-renders only the doctor UI). */
export interface DoctorState {
  isDoctorOpen: boolean;
  doctorMessages: ScriptDoctorMessage[];
  isDoctorTyping: boolean;
  isHeavyThinking: boolean;
  activeTool: string | null;
  /** Why the Doctor's answer is late (network), if it is. */
  networkWaiting: FlowWaiting | null;
  aiStatus: string | null;
  pendingToolCall: { call: ToolCall; botMsgId: string } | null;
  telemetryStatus: TelemetryStatus | null;
  /** `kind: 'answers'` for the answers of a questionnaire (shown as Markdown). */
  handleDoctorMessage: (content: string, kind?: 'answers') => Promise<void>;
  handleConfirmTool: () => Promise<void>;
  handleCancelTool: () => void;
  handleToggleDoctor: () => void;
  handleOpenDoctor: () => void;
  handleCloseDoctor: () => void;
  /** Sends a fix prompt to the Script Doctor (same as handleDoctorMessage). */
  onApplyFix: (prompt: string) => void;
}

/** Focus mode, delete dialog and highlight ids. */
export interface ProjectUi extends ProjectUiState {
  isFocusMode: boolean;
  focusedPrimitiveId: string | null;
  focusedStageId: WorkflowStage | null;
  handleFocusMode: (id: string, stage?: WorkflowStage) => void;
  handleCloseFocus: () => void;
  handleDeleteCurrentProject: () => void;
  handleCancelDelete: () => void;
}

type ProjectContextType = ProjectData & ProjectActions & DoctorState & ProjectUi;

const DataContext = createContext<ProjectData | undefined>(undefined);
const ActionsContext = createContext<ProjectActions | undefined>(undefined);
const DoctorContext = createContext<DoctorState | undefined>(undefined);
const UiContext = createContext<ProjectUi | undefined>(undefined);

/**
 * Mount with `key={user?.uid ?? 'anon'}`: a different account starts from a fresh provider (no chat, focus or
 * project state carried over, data.md D-09).
 */
export function ProjectProvider({ user, addToast, children }: { user: User | null; addToast: ToastFn; children: ReactNode }) {
  const { data, actions, ui: projectUi } = useProjects(user, addToast);
  const { currentProject, activeStage, stageContents } = data;

  const doctor = useScriptDoctor({
    currentProject,
    activeStage,
    stageContents,
    addToast,
    setRefiningBlockId: projectUi.setRefiningBlockId,
    setLastUpdatedPrimitiveId: projectUi.setLastUpdatedPrimitiveId,
    handleStageAnalyze: actions.handleStageAnalyze,
    handleStageChange: actions.handleStageChange,
    triggerStageGeneration: actions.triggerStageGeneration,
  });
  const telemetryStatus = useTelemetry();

  const { setIsDoctorOpen } = doctor;
  const handleDoctorMessage = useEvent((content: string, kind?: 'answers') => doctor.handleDoctorMessage(content, kind));
  const handleConfirmTool = useEvent(() => doctor.handleConfirmTool());
  const handleCancelTool = useEvent(() => doctor.handleCancelTool());
  const handleToggleDoctor = useEvent(() => setIsDoctorOpen((open) => !open));
  const handleOpenDoctor = useEvent(() => setIsDoctorOpen(true));
  const handleCloseDoctor = useEvent(() => setIsDoctorOpen(false));
  const onApplyFix = useEvent((prompt: string) => void doctor.handleDoctorMessage(prompt));

  const doctorValue = useMemo<DoctorState>(
    () => ({
      isDoctorOpen: doctor.isDoctorOpen,
      doctorMessages: doctor.doctorMessages,
      isDoctorTyping: doctor.isDoctorTyping,
      isHeavyThinking: doctor.isHeavyThinking,
      activeTool: doctor.activeTool,
      networkWaiting: doctor.networkWaiting,
      aiStatus: doctor.aiStatus,
      pendingToolCall: doctor.pendingToolCall,
      telemetryStatus,
      handleDoctorMessage,
      handleConfirmTool,
      handleCancelTool,
      handleToggleDoctor,
      handleOpenDoctor,
      handleCloseDoctor,
      onApplyFix,
    }),
    [
      doctor.isDoctorOpen,
      doctor.doctorMessages,
      doctor.isDoctorTyping,
      doctor.isHeavyThinking,
      doctor.networkWaiting,
      doctor.activeTool,
      doctor.aiStatus,
      doctor.pendingToolCall,
      telemetryStatus,
      handleDoctorMessage,
      handleConfirmTool,
      handleCancelTool,
      handleToggleDoctor,
      handleOpenDoctor,
      handleCloseDoctor,
      onApplyFix,
    ],
  );

  const [focus, setFocus] = useState<{ primitiveId: string; stage: WorkflowStage } | null>(null);
  const handleFocusMode = useEvent((id: string, stage?: WorkflowStage) => setFocus({ primitiveId: id, stage: stage ?? activeStage }));
  const handleCloseFocus = useEvent(() => setFocus(null));
  const handleDeleteCurrentProject = useEvent(() => {
    if (currentProject) projectUi.setProjectToDelete(currentProject.id);
  });
  const handleCancelDelete = useEvent(() => projectUi.setProjectToDelete(null));

  const uiValue = useMemo<ProjectUi>(
    () => ({
      ...projectUi,
      isFocusMode: focus !== null,
      focusedPrimitiveId: focus?.primitiveId ?? null,
      focusedStageId: focus?.stage ?? null,
      handleFocusMode,
      handleCloseFocus,
      handleDeleteCurrentProject,
      handleCancelDelete,
    }),
    [projectUi, focus, handleFocusMode, handleCloseFocus, handleDeleteCurrentProject, handleCancelDelete],
  );

  return (
    <ActionsContext.Provider value={actions}>
      <DataContext.Provider value={data}>
        <UiContext.Provider value={uiValue}>
          <DoctorContext.Provider value={doctorValue}>{children}</DoctorContext.Provider>
        </UiContext.Provider>
      </DataContext.Provider>
    </ActionsContext.Provider>
  );
}

function useRequired<T>(context: Context<T | undefined>, name: string): T {
  const value = useContext(context);
  if (value === undefined) throw new Error(`${name} must be used within a ProjectProvider`);
  return value;
}

/** Project data (projects, currentProject, activeStage, stageContents, loading flags, syncStatus, hydrationState). */
export const useProjectData = () => useRequired(DataContext, 'useProjectData');
/** Stable project actions: never re-renders on its own. */
export const useProjectActions = () => useRequired(ActionsContext, 'useProjectActions');
/** Script Doctor state and actions. */
export const useDoctor = () => useRequired(DoctorContext, 'useDoctor');
/** Focus mode, delete dialog, refining and last-updated ids. */
export const useProjectUi = () => useRequired(UiContext, 'useProjectUi');

/**
 * Compatibility hook: everything above merged (same field names as before). Re-renders on any change;
 * prefer the narrow hooks.
 */
export function useProject(): ProjectContextType {
  const data = useProjectData();
  const actions = useProjectActions();
  const doctor = useDoctor();
  const ui = useProjectUi();
  return useMemo(() => ({ ...data, ...actions, ...doctor, ...ui }), [data, actions, doctor, ui]);
}
