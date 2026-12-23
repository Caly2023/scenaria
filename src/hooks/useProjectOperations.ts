import { collection, doc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import i18n from '../i18n';
import { db } from '../lib/firebase';
import { deleteProject, initializeProjectWithPrimitives } from '../services/firebase/repo';
import { errorMessage } from '../utils/actionUtils';
import type { ExtractedData, Project, ProjectFormat, ToastFn } from '../types';
import { useEvent } from './useEvent';
import { buildNewProject } from '../shared/newProject';

interface UseProjectOperationsProps {
  user: User | null;
  projects: Project[];
  currentProject: Project | null;
  addToast: ToastFn;
  setBusy: (busy: boolean) => void;
  handleProjectSelect: (id: string, project?: Project) => void;
  handleProjectExit: () => void;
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
    const { projectData, primitives, now } = buildNewProject(user.uid, extractedData, {
      untitled: i18n.t('notifications.untitledProject'),
      format,
    });
    const projectId = doc(collection(db, 'projects')).id;
    const optimistic = { id: projectId, ...projectData, createdAt: now, updatedAt: now } as unknown as Project;

    setBusy(true);
    try {
      const committed = initializeProjectWithPrimitives({ projectId, projectData, primitives: primitives.map((p) => ({ ...p })) });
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
