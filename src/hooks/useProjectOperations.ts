import { collection, doc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import i18n from '../i18n';
import { db } from '../lib/firebase';
import { deleteProject, initializeProjectWithPrimitives, type InitialPrimitive } from '../services/firebase/repo';
import { stageRegistry } from '../config/stageRegistry';
import { errorMessage } from '../utils/actionUtils';
import type { ExtractedData, Project, ProjectFormat, ToastFn, WorkflowStage } from '../types';
import type { StageState } from '../types/stageContract';
import { useEvent } from './useEvent';

const TITLE_MAX = 200; // firestore.rules: metadata.title is a string of at most 200 characters

interface UseProjectOperationsProps {
  user: User | null;
  projects: Project[];
  currentProject: Project | null;
  addToast: ToastFn;
  setBusy: (busy: boolean) => void;
  handleProjectSelect: (id: string, project?: Project) => void;
  handleProjectExit: () => void;
}

/** The project document and first brief primitives created from the discovery conversation. */
export function buildNewProject(uid: string, format: ProjectFormat | 'Auto' | undefined, extracted: ExtractedData | undefined) {
  const meta = (extracted?.metadata ?? {}) as Partial<Record<string, unknown>>;
  const str = (value: unknown) => (typeof value === 'string' ? value : '');
  const title = (str(meta.title).trim() || i18n.t('notifications.untitledProject')).slice(0, TITLE_MAX);
  const logline = extracted?.logline || str(meta.logline);
  const synopsis = extracted?.synopsis || str(meta.synopsis);
  const productionNotes = extracted?.productionNotes || str(meta.productionNotes);
  const now = Date.now();

  const projectData = {
    metadata: {
      title,
      format: str(meta.format) || format || 'Auto',
      genre: str(meta.genre),
      tone: str(meta.tone),
      logline,
      languages: Array.isArray(meta.languages) ? meta.languages.filter((l): l is string => typeof l === 'string') : [],
      targetDuration: str(meta.targetDuration),
      productionNotes,
      synopsis,
    },
    stageAnalyses: {
      'Project Brief': {
        evaluation: 'Project initialized from discovery conversation.',
        isReady: true,
        issues: [],
        recommendations: [],
        suggestedPrompt: '',
        updatedAt: now,
      },
    },
    stageStates: { 'Project Brief': 'excellent' as StageState },
    collaborators: [uid],
    ownerId: uid,
    activeStage: 'Project Brief' as WorkflowStage,
    validatedStages: [] as WorkflowStage[],
  };

  const subcollection = stageRegistry.getCollectionName('Project Brief');
  const primitives: InitialPrimitive[] = [
    { title: 'Logline', content: logline, primitiveType: 'logline', order: 1, subcollection },
    { title: 'Synopsis', content: synopsis, primitiveType: 'synopsis', order: 2, subcollection },
    { title: 'Production Notes', content: productionNotes, primitiveType: 'production_notes', order: 3, subcollection },
  ].filter((p) => p.content);

  return { projectData, primitives, now };
}

export function useProjectOperations({
  user,
  projects,
  currentProject,
  addToast,
  setBusy,
  handleProjectSelect,
  handleProjectExit,
}: UseProjectOperationsProps) {
  /** Creates the project and opens it. Throws on failure (HomePage relies on it), after showing the error. */
  const handleProjectCreate = useEvent(async (_idea: string, format?: ProjectFormat, extractedData?: ExtractedData) => {
    if (!user) return;
    const { projectData, primitives, now } = buildNewProject(user.uid, format, extractedData);
    const projectId = doc(collection(db, 'projects')).id;
    const optimistic = { id: projectId, ...projectData, createdAt: now, updatedAt: now } as unknown as Project;

    setBusy(true);
    try {
      const committed = initializeProjectWithPrimitives({ projectId, projectData, primitives });
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        // Offline: Firestore applies the batch locally now and sends it once online; open the project right away.
        committed.catch((error) => addToast(`${i18n.t('notifications.projectCreateFailed')} ${errorMessage(error)}`, 'error'));
      } else {
        await committed;
      }
      handleProjectSelect(projectId, optimistic);
    } catch (error) {
      console.error('[project] create failed', error);
      addToast(`${i18n.t('notifications.projectCreateFailed')} ${errorMessage(error)}`, 'error');
      throw error;
    } finally {
      setBusy(false);
    }
  });

  /** Deletes a project the user owns (content, legacy collections, then the document). Errors are shown. */
  const handleProjectDelete = useEvent(async (projectId: string) => {
    if (!user) return;
    const project = currentProject?.id === projectId ? currentProject : projects.find((p) => p.id === projectId);
    // Old projects have no ownerId: the rules decide (only the owner, or an admin, may delete).
    if (project?.ownerId && project.ownerId !== user.uid) {
      addToast(i18n.t('notifications.projectDeleteNotOwner'), 'error');
      return;
    }
    if (currentProject?.id === projectId) handleProjectExit();
    try {
      await deleteProject(projectId);
    } catch (error) {
      console.error('[project] delete failed', error);
      addToast(`${i18n.t('notifications.projectDeleteFailed')} ${errorMessage(error)}`, 'error');
      throw error;
    }
  });

  return { handleProjectCreate, handleProjectDelete };
}
