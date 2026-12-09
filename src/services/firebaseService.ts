import { subcollectionApi } from "./firebase/subcollectionEndpoints";

/**
 * The RTK Query API: live queries (`getProjects`, `getProjectById`, `getSubcollection`) and the write endpoints
 * that services call with `store.dispatch(firebaseService.endpoints.X.initiate(args)).unwrap()`.
 * Hooks and new code can call the plain functions of `./firebase/repo` instead (same names and arguments).
 */
export const firebaseService = subcollectionApi;

export * from "./firebase/projectEndpoints";
export * from "./firebase/subcollectionEndpoints";
export * as firebaseRepo from "./firebase/repo";
export type { DataError } from "./firebase/utils";
