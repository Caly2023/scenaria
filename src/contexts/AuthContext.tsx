import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  clearLocalFirestoreCache,
  signOutUser,
  updateCurrentUserProfile,
  waitForQueuedWrites,
} from '../lib/firebase';
import { bindDiscoveryToUser, resetDataCache } from '../store';
import { purgeAccountStorage, removeLegacyPersistedState } from '../store/localData';
import { liveReleaseAll } from '../services/firebase/live';
import { telemetryService } from '../services/telemetryService';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export interface UserProfile {
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  providerId?: string;
}

interface AuthContextValue {
  user: User | null;
  /** Plain copy of the profile fields; a new object after `updateProfile`, so readers re-render. */
  profile: UserProfile | null;
  isAuthReady: boolean;
  isOffline: boolean;
  updateProfile: (profile: { displayName?: string; photoURL?: string }) => Promise<void>;
  /** Saves pending edits, signs out, then wipes every local copy of the account's data and reloads. */
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

/** Work to finish before signing out (e.g. debounced edits), registered by the data hooks. */
const beforeSignOut = new Set<() => Promise<unknown> | void>();
export function registerBeforeSignOut(task: () => Promise<unknown> | void): () => void {
  beforeSignOut.add(task);
  return () => beforeSignOut.delete(task);
}

const toProfile = (user: User | null): UserProfile | null =>
  user
    ? {
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        providerId: user.providerData[0]?.providerId,
      }
    : null;

/** The single Firebase Auth listener of the app (data.md 1.2, F-07). */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const isOnline = useOnlineStatus();

  useEffect(() => {
    removeLegacyPersistedState();
    return onAuthStateChanged(auth, (next) => {
      // Load this user's discovery chat before rendering them, so HomePage reopens it on the first render.
      bindDiscoveryToUser(next?.uid ?? null);
      setUser(next);
      setProfile(toProfile(next));
      setIsAuthReady(true);
    });
  }, []);

  const updateProfile = useCallback(async (changes: { displayName?: string; photoURL?: string }) => {
    await updateCurrentUserProfile(changes);
    // `updateProfile` mutates auth.currentUser in place: publish a fresh copy.
    setProfile(toProfile(auth.currentUser));
  }, []);

  const signOut = useCallback(async () => {
    await Promise.all([...beforeSignOut].map((task) => Promise.resolve(task()).catch(() => undefined)));
    await waitForQueuedWrites(3000);
    await signOutUser();
    resetDataCache();
    liveReleaseAll();
    telemetryService.reset();
    purgeAccountStorage();
    bindDiscoveryToUser(null);
    await clearLocalFirestoreCache();
    // Firestore is terminated after clearing its cache: start again from a clean page (login screen).
    window.location.replace(window.location.pathname);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ user, profile, isAuthReady, isOffline: !isOnline, updateProfile, signOut }),
    [user, profile, isAuthReady, isOnline, updateProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
