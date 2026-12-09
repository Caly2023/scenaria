/** Listener keys shared by the RTK Query endpoints and the one-shot readers (one key per cache entry). */
export interface SubcollectionArgs {
  projectId: string;
  collectionName: string;
  orderByField?: string;
}

export const projectsKey = (userId: string) => `projects?member=${userId}`;
export const projectKey = (projectId: string) => `projects/${projectId}`;
export const subcollectionKey = ({ projectId, collectionName, orderByField }: SubcollectionArgs) =>
  `projects/${projectId}/${collectionName}?orderBy=${orderByField ?? ''}`;
