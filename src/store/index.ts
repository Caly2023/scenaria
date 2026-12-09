import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import { firebaseService } from '../services/firebaseService';
import discoveryReducer, { hydrateDiscovery, resetDiscovery } from './discoverySlice';
import { loadDiscovery, saveDiscovery } from './discoveryPersistence';

/**
 * Redux holds two things: the RTK Query cache of live Firestore listeners (never persisted: Firestore's own
 * IndexedDB cache handles offline, see lib/firebase.ts) and the discovery chat (persisted per user in
 * sessionStorage, see bindDiscoveryToUser).
 */
export const store = configureStore({
  reducer: {
    [firebaseService.reducerPath]: firebaseService.reducer,
    discovery: discoveryReducer,
  },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(firebaseService.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

let unbindDiscovery: (() => void) | null = null;

/**
 * Loads the signed-in user's discovery chat and saves it on change; `null` (signed out) clears it from memory.
 * Called by AuthProvider whenever the uid changes, before the new user is rendered.
 */
export function bindDiscoveryToUser(uid: string | null): void {
  unbindDiscovery?.();
  unbindDiscovery = null;
  if (!uid) {
    store.dispatch(resetDiscovery());
    return;
  }
  store.dispatch(hydrateDiscovery(loadDiscovery(uid) ?? { sessions: {}, currentIdea: null }));

  let last = store.getState().discovery;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const save = () => {
    timer = null;
    saveDiscovery(uid, store.getState().discovery);
  };
  const unsubscribe = store.subscribe(() => {
    const next = store.getState().discovery;
    if (next === last) return;
    last = next;
    if (!timer) timer = setTimeout(save, 300);
  });
  unbindDiscovery = () => {
    unsubscribe();
    if (timer) {
      clearTimeout(timer);
      save();
    }
  };
}

/** Forgets every live Firestore listener and cached query (sign-out). */
export function resetDataCache(): void {
  store.dispatch(firebaseService.util.resetApiState());
}

/**
 * @deprecated Compatibility shim for `<PersistGate persistor={persistor}>` in src/app/providers.tsx, which the
 * UI layer removes. redux-persist is gone: there is nothing to rehydrate, so the gate opens immediately.
 */
export const persistor = {
  pause() {},
  persist() {},
  purge: () => Promise.resolve(),
  flush: () => Promise.resolve(),
  dispatch: <A>(action: A): A => action,
  getState: () => ({ registry: [] as string[], bootstrapped: true }),
  subscribe: (_callback: () => unknown) => () => undefined,
};
