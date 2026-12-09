import {
  collection,
  query,
  where,
  doc,
  getDocs,
  onSnapshot,
  updateDoc,
  deleteDoc,
  orderBy,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { db } from "../../lib/firebase";
import { stageRegistry } from "../../config/stageRegistry";
import { Project } from "../../types";
import { classifyError, ClassifiedError } from "../../lib/errorClassifier";
import { serializeData } from "./utils";
import { baseApi } from "./baseApi";

export const projectApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProjects: builder.query<Project[], string>({
      async queryFn(userId): Promise<{ data: Project[] } | { error: ClassifiedError }> {
        if (!userId) return { data: [] };
        try {
          const q = query(
            collection(db, "projects"),
            where("collaborators", "array-contains", userId),
            orderBy("updatedAt", "desc"),
          );
          const snapshot = await getDocs(q);
          const projs = snapshot.docs
            .map((doc) => ({ id: doc.id, ...doc.data() }) as Project)
            .filter(
              (p) => typeof p.metadata?.title === "string" && p.metadata?.title.trim() !== "",
            );
          return { data: serializeData<Project[]>(projs) };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: "Project" as const, id })),
              { type: "Project", id: "LIST" },
            ]
          : [{ type: "Project", id: "LIST" }],

      async onCacheEntryAdded(
        userId,
        { updateCachedData, cacheDataLoaded, cacheEntryRemoved },
      ) {
        if (!userId) return;
        let unsubscribe = () => {};
        try {
          await cacheDataLoaded;
          const q = query(
            collection(db, "projects"),
            where("collaborators", "array-contains", userId),
            orderBy("updatedAt", "desc"),
          );
          unsubscribe = onSnapshot(q, (snapshot) => {
            const projs = snapshot.docs
              .map((doc) => ({ id: doc.id, ...doc.data() }) as Project)
              .filter(
                (p) => typeof p.metadata?.title === "string" && p.metadata?.title.trim() !== "",
              );
            updateCachedData(() => serializeData<Project[]>(projs));
          });
        } catch {
          // cacheDataLoaded rejects when the entry is removed before loading: nothing to listen to.
        }
        await cacheEntryRemoved;
        unsubscribe();
      },
    }),

    getProjectById: builder.query<Project | null, string>({
      async queryFn(projectId): Promise<{ data: Project | null } | { error: ClassifiedError | { message: string; status: number } }> {
        if (!projectId) return { data: null };
        try {
          const { getDoc } = await import("firebase/firestore");
          const docRef = doc(db, "projects", projectId);
          const snapshot = await getDoc(docRef);
          if (!snapshot.exists()) {
            return { error: { message: "Project not found", status: 404 } };
          }
          const data = { id: snapshot.id, ...snapshot.data() } as Project;
          return { data: serializeData<Project>(data) };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      providesTags: (_result, _error, id) => [{ type: "Project", id }],
      async onCacheEntryAdded(
        projectId,
        { updateCachedData, cacheDataLoaded, cacheEntryRemoved },
      ) {
        if (!projectId) return;
        let unsubscribe = () => {};
        try {
          await cacheDataLoaded;
          unsubscribe = onSnapshot(
            doc(db, "projects", projectId),
            (snapshot) => {
              if (snapshot.exists()) {
                updateCachedData(
                  () => serializeData<Project>(({ id: snapshot.id, ...snapshot.data() }) as Project),
                );
              } else {
                updateCachedData(() => null);
              }
            },
          );
        } catch {
          // cacheDataLoaded rejects when the entry is removed before loading: nothing to listen to.
        }
        await cacheEntryRemoved;
        unsubscribe();
      },
    }),

    updateProjectField: builder.mutation<
      null,
      { id: string; field: string; content: unknown }
    >({
      async queryFn({ id, field, content }) {
        if (!id || !field) return { error: { message: "Missing id or field", status: 400 } };
        try {
          await updateDoc(doc(db, "projects", id), {
            [field]: content,
            updatedAt: serverTimestamp(),
          });
          return { data: null };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      async onQueryStarted(
        { id, field, content },
        { dispatch, queryFulfilled },
      ) {
        const patchResult = dispatch(
          projectApi.util.updateQueryData("getProjectById", id, (draft) => {
            if (draft) {
              if (field.includes(".")) {
                const parts = field.split(".");
                let current = draft as unknown as Record<string, Record<string, unknown>>;
                for (let i = 0; i < parts.length - 1; i++) {
                  if (!current[parts[i]]) current[parts[i]] = {};
                  current = current[parts[i]] as Record<string, Record<string, unknown>>;
                }
                (current as Record<string, unknown>)[parts[parts.length - 1]] = content;
              } else {
                (draft as unknown as Record<string, unknown>)[field] = content;
              }
            }
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),

    updateProjectMetadata: builder.mutation<
      null,
      { id: string; metadata: Record<string, unknown> }
    >({
      async queryFn({ id, metadata }) {
        if (!id) return { error: { message: "Missing id", status: 400 } };
        try {
          await updateDoc(doc(db, "projects", id), {
            metadata,
            updatedAt: serverTimestamp(),
          });
          return { data: null };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      async onQueryStarted({ id, metadata }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          projectApi.util.updateQueryData("getProjectById", id, (draft) => {
            if (draft) {
              draft.metadata = metadata as unknown as Project["metadata"];
            }
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),

    updateProjectFields: builder.mutation<
      null,
      { id: string; updates: Record<string, unknown> }
    >({
      async queryFn({ id, updates }) {
        if (!id) return { error: { message: "Missing id", status: 400 } };
        try {
          await updateDoc(doc(db, "projects", id), {
            ...updates,
            updatedAt: serverTimestamp(),
          });
          return { data: null };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      async onQueryStarted({ id, updates }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          projectApi.util.updateQueryData("getProjectById", id, (draft) => {
            if (draft) {
              Object.entries(updates).forEach(([field, content]) => {
                if (field.includes(".")) {
                  const parts = field.split(".");
                  let current = draft as unknown as Record<string, Record<string, unknown>>;
                  for (let i = 0; i < parts.length - 1; i++) {
                    if (!current[parts[i]]) current[parts[i]] = {};
                    current = current[parts[i]] as Record<string, Record<string, unknown>>;
                  }
                  (current as Record<string, unknown>)[parts[parts.length - 1]] = content;
                } else {
                  (draft as unknown as Record<string, unknown>)[field] = content;
                }
              });
            }
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),

    deleteProject: builder.mutation<null, string>({
      async queryFn(projectId) {
        if (!projectId) return { error: { message: "Missing projectId", status: 400 } };
        try {
          const subcollections = stageRegistry.getAllCollectionNames();
          
          // Delete all documents in known subcollections using batches
          await Promise.all(subcollections.map(async (sub) => {
            const subSnap = await getDocs(
              collection(db, "projects", projectId, sub),
            );
            
            if (!subSnap.empty) {
              const docs = subSnap.docs;
              // Process in batches of 500 (Firestore limit)
              for (let i = 0; i < docs.length; i += 500) {
                const batch = writeBatch(db);
                docs.slice(i, i + 500).forEach((subDoc) => {
                  batch.delete(subDoc.ref);
                });
                await batch.commit();
              }
            }
          }));

          // Finally delete the root project document
          await deleteDoc(doc(db, "projects", projectId));
          
          return { data: null };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      invalidatesTags: ["Project"],
    }),

    initializeProjectWithPrimitives: builder.mutation<
      string,
      { projectId?: string; projectData: Partial<Project>; primitives: { subcollection?: string; [key: string]: unknown }[] }
    >({
      async queryFn({ projectId, projectData, primitives }): Promise<{ data: string } | { error: ClassifiedError }> {
        try {
          console.log("[FirebaseService] Initializing project with primitives:", {
            projectId,
            metadata: projectData.metadata,
            primitivesCount: primitives.length,
          });
          const projectRef = projectId
            ? doc(db, "projects", projectId)
            : doc(collection(db, "projects"));
          const batch = writeBatch(db);

          batch.set(projectRef, {
            ...(projectData as Record<string, unknown>),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          primitives.forEach((p) => {
            const collectionName = (p.subcollection as string | undefined) || "draft_primitives";
            const primRef = doc(
              collection(db, "projects", projectRef.id, collectionName),
            );
            const { subcollection: _subcollection, ...dataToSave } = p;
            batch.set(primRef, {
              ...dataToSave,
              projectId: projectRef.id,
              createdAt: serverTimestamp(),
            });
          });

          await batch.commit();
          return { data: projectRef.id };
        } catch (error: unknown) {
          return { error: classifyError(error) };
        }
      },
      invalidatesTags: ["Project"],
    }),
  }),
});

export const {
  useGetProjectsQuery,
  useGetProjectByIdQuery,
  useUpdateProjectFieldMutation,
  useUpdateProjectMetadataMutation,
  useUpdateProjectFieldsMutation,
  useDeleteProjectMutation,
  useInitializeProjectWithPrimitivesMutation,
} = projectApi;
