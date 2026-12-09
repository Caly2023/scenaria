import { useAuth } from '../contexts/AuthContext';

/**
 * @deprecated Use `useAuth()` (contexts/AuthContext.tsx). Same return shape as before, now read from the single
 * AuthProvider instead of opening a second auth listener and a connection test per caller.
 * `connectionError` is true when signed out while offline (sign-in is impossible).
 */
export function useAppAuth() {
  const { user, isAuthReady, isOffline } = useAuth();
  const connectionError = isAuthReady && !user && isOffline;
  return { user, isAuthReady, isOffline, connectionError, connectionErrorInfo: null };
}
