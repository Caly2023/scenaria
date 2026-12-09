import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import type { User } from 'firebase/auth';
import i18n from '../i18n';
import type { ContentPrimitive, Project, ToastFn, WorkflowStage } from '../types';
import { useGetProjectByIdQuery, useGetProjectsQuery } from '../services/firebaseService';
import { buildStageContentsMap } from '../lib/stageContent';
import { stageRegistry } from '../config/stageRegistry';
import { buildRoute, DEFAULT_STAGE, readSavedStage, saveStage, toStage } from '../config/routes';
import { telemetryService } from '../services/telemetryService';
import { useAppDispatch } from '../store';
import { resetDiscovery } from '../store/discoverySlice';
import { useStageCollections } from './useStageCollections';
import { getRoute, notifyRouteChange, subscribeRoute } from './routeStore';
import { useEvent } from './useEvent';

export interface ProjectQueries {
  projects: Project[];
  isProjectsLoading: boolean;
  currentProject: Project | null;
  currentProjectId: string | null;
  activeStage: WorkflowStage;
  /** Ordered primitives of every stage of `currentProjectId` (never another project's). */
  stageContents: Record<WorkflowStage, ContentPrimitive[]>;
  isProjectLoading: boolean;
  isStageLoading: boolean;
  isProjectNotFound: boolean;
  handleProjectSelect: (id: string, project?: Project) => void;
  handleProjectExit: () => void;
  handleStageChange: (stage: WorkflowStage) => void;
}

const migrated = new Set<string>();

/**
 * Reads of the open project (data.md 1.3, D-02, D-13, D-16):
 * - the hash is the single source of truth for (projectId, stage); the stage is validated, with the stage saved on
 *   this device or the first stage as fallback;
 * - `currentProject` comes from the project listener, or from the projects list (or the just-created project)
 *   while that listener starts;
 * - the six stage listeners of the open project feed `stageContents`.
 */
export function useProjectQueries(user: User | null, addToast: ToastFn): ProjectQueries {
  const dispatch = useAppDispatch();
  const route = useSyncExternalStore(subscribeRoute, getRoute, getRoute);
  const currentProjectId = route.projectId;

  const activeStage: WorkflowStage = useMemo(
    () => route.stage ?? (currentProjectId ? readSavedStage(currentProjectId) : null) ?? DEFAULT_STAGE,
    [route.stage, currentProjectId],
  );

  // `#/project/<id>` without a (valid) stage: show the stage chosen above in the URL too.
  useEffect(() => {
    if (currentProjectId && !route.stage) {
      window.history.replaceState(null, '', buildRoute(currentProjectId, activeStage));
      notifyRouteChange();
    }
  }, [currentProjectId, route.stage, activeStage]);

  const uid = user?.uid ?? '';
  const projectsQuery = useGetProjectsQuery(uid, { skip: !uid });
  const projects = projectsQuery.currentData ?? EMPTY_PROJECTS;

  const projectsFailed = projectsQuery.isError;
  useEffect(() => {
    if (projectsFailed) addToast(i18n.t('notifications.projectsLoadFailed'), 'error');
  }, [projectsFailed, addToast]);

  const projectQuery = useGetProjectByIdQuery(currentProjectId ?? '', { skip: !uid || !currentProjectId });

  // The project just created (handleProjectSelect(id, project)) until its listener delivers.
  const [optimistic, setOptimistic] = useState<Project | null>(null);

  const currentProject = useMemo<Project | null>(() => {
    if (!currentProjectId) return null;
    const live = projectQuery.currentData;
    if (live !== undefined) return live; // null: the document does not exist (or is not readable)
    return projects.find((p) => p.id === currentProjectId) ?? (optimistic?.id === currentProjectId ? optimistic : null);
  }, [currentProjectId, projectQuery.currentData, projects, optimistic]);

  const isProjectNotFound =
    !!currentProjectId && !currentProject && (projectQuery.currentData === null || projectQuery.isError);
  const isProjectLoading = !!currentProjectId && !currentProject && !isProjectNotFound;

  // One-time fixes of old documents, once per project per session (not on every snapshot).
  const projectForMigration = currentProject;
  useEffect(() => {
    if (!projectForMigration || migrated.has(projectForMigration.id)) return;
    migrated.add(projectForMigration.id);
    void import('../services/migrationService').then((m) => m.migrateProjectIfNeeded(projectForMigration));
  }, [projectForMigration]);

  const collections = useStageCollections(currentProjectId);
  const stageContents = useMemo(() => buildStageContentsMap(collections.data), [collections.data]);

  // The Script Doctor reads the ID-map from the live contents (built only when it asks for it).
  useEffect(() => {
    telemetryService.syncProject(currentProjectId, stageContents, (stageId) => stageRegistry.getCollectionName(stageId));
  }, [currentProjectId, stageContents]);

  const handleProjectSelect = useEvent((id: string, project?: Project) => {
    setOptimistic(project ?? null);
    window.location.hash = buildRoute(id, readSavedStage(id) ?? DEFAULT_STAGE);
  });

  // "Nouvelle histoire": always land on the home input, never on a discovery chat left over from an earlier idea.
  const handleProjectExit = useEvent(() => {
    setOptimistic(null);
    dispatch(resetDiscovery());
    if (window.location.hash) {
      // Drop the hash without leaving a bare "#" in the URL; Back returns to the project.
      window.history.pushState(null, '', window.location.pathname + window.location.search);
      notifyRouteChange();
    }
  });

  const handleStageChange = useEvent((stage: WorkflowStage) => {
    const valid = toStage(stage);
    if (!valid || !currentProjectId) return;
    saveStage(currentProjectId, valid);
    window.location.hash = buildRoute(currentProjectId, valid);
  });

  return {
    projects,
    isProjectsLoading: !!uid && projectsQuery.currentData === undefined && !projectsQuery.isError,
    currentProject,
    currentProjectId,
    activeStage,
    stageContents,
    isProjectLoading,
    isStageLoading: !!currentProjectId && collections.isLoading,
    isProjectNotFound,
    handleProjectSelect,
    handleProjectExit,
    handleStageChange,
  };
}

const EMPTY_PROJECTS: Project[] = [];
