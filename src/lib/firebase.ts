import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, updateProfile, connectAuthEmulator } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, connectFirestoreEmulator } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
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

export async function testConnection() {
  try {
    // Attempt to fetch a non-existent doc to test connectivity and permissions
    await getDocFromServer(doc(db, 'system', 'connectivity'));
  } catch (error: unknown) {
    const err = error as { code?: string };
    if (err.code === 'failed-precondition' || err.code === 'permission-denied') {
      // These are "expected" if the doc is truly restricted, 
      // but they still mean we can talk to the server.
      return;
    }
    console.error("Firebase connection test failed: ", error);
    throw error;
  }
}
