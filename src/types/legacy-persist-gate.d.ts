/**
 * TEMPORARY: redux-persist was removed (Firestore's IndexedDB cache replaces it). src/app/providers.tsx still
 * wraps the app in `<PersistGate persistor={persistor}>` until the UI layer drops it; this declaration keeps that
 * import type-checking meanwhile (`persistor` in src/store is a no-op shim). Delete this file with the import.
 */
declare module 'redux-persist/integration/react' {
  import type { ComponentType, ReactNode } from 'react';

  export const PersistGate: ComponentType<{
    loading?: ReactNode;
    persistor: { getState(): { bootstrapped: boolean }; subscribe(callback: () => unknown): () => unknown };
    children?: ReactNode;
  }>;
}
