import { collection, doc, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../../lib/firebase";
import type { Project } from "../../types";
import { baseApi } from "./baseApi";
import { projectKey, projectsKey } from "./keys";
import type { Subscribe } from "./live";
import { followLive, liveQueryFn, mutationQueryFn } from "./liveEndpoint";
import * as repo from "./repo";
import { snapshotData } from "./utils";

const hasTitle = (p: Project) => typeof p.metadata?.title === "string" && p.metadata.title.trim() !== "";

/** Projects the user is a member of, most recent first (needs the composite index in firestore.indexes.json). */
export const subscribeProjects = (userId: string): Subscribe<Project[]> => (next, fail) =>
  onSnapshot(
    query(collection(db, "projects"), where("collaborators", "array-contains", userId), orderBy("updatedAt", "desc")),
    (snap) => next(snap.docs.map((d) => snapshotData<Project>(d)).filter(hasTitle)),
    fail,
  );

/** One project document; `null` when it does not exist. */
export const subscribeProject = (projectId: string): Subscribe<Project | null> => (next, fail) =>
  onSnapshot(
    doc(db, "projects", projectId),
    (snap) => next(snap.exists() ? snapshotData<Project>(snap) : null),
    fail,
  );

const REFETCH = { subscribe: false, forceRefetch: true } as const;

export const projectApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProjects: builder.query<Project[], string>({
      queryFn: (userId) => (userId ? liveQueryFn(projectsKey(userId), subscribeProjects(userId)) : { data: [] }),
      async onCacheEntryAdded(userId, lifecycle) {
        if (!userId) return;
        await followLive(projectsKey(userId), lifecycle, () => projectApi.endpoints.getProjects.initiate(userId, REFETCH));
      },
    }),

    /** `data` is `null` when the project does not exist (deleted, or a bad link). */
    getProjectById: builder.query<Project | null, string>({
      queryFn: (projectId) => (projectId ? liveQueryFn(projectKey(projectId), subscribeProject(projectId)) : { data: null }),
      async onCacheEntryAdded(projectId, lifecycle) {
        if (!projectId) return;
        await followLive(projectKey(projectId), lifecycle, () => projectApi.endpoints.getProjectById.initiate(projectId, REFETCH));
      },
    }),

    /** Updates project fields; dotted field paths (`metadata.title`) only touch that field. */
    updateProject: builder.mutation<null, repo.UpdateProjectArgs>({
      queryFn: (args) => mutationQueryFn(() => repo.updateProject(args)),
    }),
    /** Alias of `updateProject({ id, updates: { [field]: content } })`. */
    updateProjectField: builder.mutation<null, { id: string; field: string; content: unknown }>({
      queryFn: (args) => mutationQueryFn(() => repo.updateProjectField(args)),
    }),
    /** Alias of `updateProject`. */
    updateProjectFields: builder.mutation<null, { id: string; updates: Record<string, unknown> }>({
      queryFn: (args) => mutationQueryFn(() => repo.updateProjectFields(args)),
    }),
    /** Writes each metadata key as `metadata.<key>`, so concurrent edits of other keys are kept. */
    updateProjectMetadata: builder.mutation<null, { id: string; metadata: Record<string, unknown> }>({
      queryFn: (args) => mutationQueryFn(() => repo.updateProjectMetadata(args)),
    }),
    deleteProject: builder.mutation<null, string>({
      queryFn: (projectId) => mutationQueryFn(() => repo.deleteProject(projectId)),
    }),
    initializeProjectWithPrimitives: builder.mutation<
      string,
      { projectId?: string; projectData: Partial<Project> & Record<string, unknown>; primitives: repo.InitialPrimitive[] }
    >({
      queryFn: (args) => mutationQueryFn(() => repo.initializeProjectWithPrimitives(args)),
    }),
  }),
});

export const { useGetProjectsQuery, useGetProjectByIdQuery } = projectApi;

/** @deprecated Kept for useStageLifecycle (AI-owned); new code calls `firebaseRepo.updateProjectFields`. */
export const { useUpdateProjectFieldsMutation } = projectApi;
