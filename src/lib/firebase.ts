import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, updateProfile, connectAuthEmulator } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  memoryLocalCache,
  connectFirestoreEmulator,
  clearIndexedDbPersistence,
  terminate,
  waitForPendingWrites,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

/**
 * Firestore keeps its own copy of the data in IndexedDB, shared by every open tab: the app starts offline,
 * reloads instantly from that cache and queues the writes made offline. It is the only client-side copy of
 * project data. Environments without IndexedDB (unit tests, some private modes) fall back to memory.
 */
const hasIndexedDb = typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';

export const db = initializeFirestore(
  app,
  {
    localCache: hasIndexedDb
      ? persistentLocalCache({ tabManager: persistentMultipleTabManager() })
      : memoryLocalCache(),
    // A field set to `undefined` is dropped instead of failing the whole write.
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId,
);
const googleProvider = new GoogleAuthProvider();

// Local development against the Firebase emulators (npm run dev:emulators).
if (process.env.NEXT_PUBLIC_FIREBASE_EMULATORS === 'true') {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

export const signInWithGoogle = () => signInWithPopup(auth, googleProvider);
export const signOutUser = () => signOut(auth);
export const updateCurrentUserProfile = (profile: { displayName?: string; photoURL?: string }) => {
  if (!auth.currentUser) {
    throw new Error('No authenticated user');
  }

  return updateProfile(auth.currentUser, profile);
};

/** Resolves when every queued write reached the server, or after `timeoutMs` (offline). */
export async function waitForQueuedWrites(timeoutMs: number): Promise<void> {
  await Promise.race([
    waitForPendingWrites(db).catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

/**
 * Deletes the local Firestore cache (IndexedDB), which is shared by every account on the device, so the next
 * person cannot read the previous user's projects. Firestore is terminated first: reload the page afterwards.
 */
export async function clearLocalFirestoreCache(): Promise<void> {
  if (!hasIndexedDb) return;
  try {
    await terminate(db);
    await clearIndexedDbPersistence(db);
  } catch (error) {
    // Another tab still holds the cache open; it is cleared when that tab signs out.
    console.warn('[firebase] Local cache not cleared:', error);
  }
}
