import { createApi, fakeBaseQuery } from "@reduxjs/toolkit/query/react";
import type { DataError } from "./utils";

/**
 * RTK Query is used only as the "live query" cache: each query entry owns one Firestore listener (live.ts).
 * There are no tags: listeners deliver every change, so nothing is ever invalidated or refetched by hand.
 */
export const baseApi = createApi({
  reducerPath: "firebaseService",
  baseQuery: fakeBaseQuery<DataError>(),
  endpoints: () => ({}),
});
