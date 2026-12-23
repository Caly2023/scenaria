import Constants from 'expo-constants';
import { randomUUID } from 'expo-crypto';
import { deleteDoc, doc, getDocFromServer, onSnapshot } from '@react-native-firebase/firestore';
import { getIdToken } from '@react-native-firebase/auth';
import { AiError } from '@shared/aiErrors';
import { createFlowCaller, parseJob, type JobOutcome, type JobStore } from '@shared/flowCaller';
import type { SharedFlows } from '@shared/api';
import { auth, db } from './firebase';
import { network } from './network';

/** The Scenaria web server (app.config.ts `extra.apiUrl`, from EXPO_PUBLIC_API_URL). */
const API_URL = String((Constants.expoConfig?.extra as { apiUrl?: string } | undefined)?.apiUrl ?? 'https://scenaria-liard.vercel.app').replace(/\/$/, '');

function jobRef(jobId: string) {
  const uid = auth.currentUser?.uid;
  return uid ? doc(db, 'users', uid, 'aiJobs', jobId) : null;
}

/** The answers the server saves (users/{uid}/aiJobs), read with the native SDK. */
const jobs: JobStore = {
  watch(jobId, signal) {
    const ref = jobRef(jobId);
    if (!ref) return { result: Promise.resolve(null), stop: () => undefined, isUnavailable: () => true };
    let unavailable = false;
    let unsubscribe: () => void = () => undefined;
    let finish: (value: JobOutcome | null) => void = () => undefined;
    const result = new Promise<JobOutcome | null>((resolve) => {
      const onAbort = () => finish(null);
      finish = (value) => {
        unsubscribe();
        signal?.removeEventListener('abort', onAbort);
        resolve(value);
      };
      signal?.addEventListener('abort', onAbort, { once: true });
      unsubscribe = onSnapshot(
        ref,
        (snapshot) => {
          const outcome = parseJob(snapshot.data());
          if (outcome) finish(outcome);
        },
        () => {
          unavailable = true;
          finish(null);
        },
      );
    });
    return { result, stop: () => finish(null), isUnavailable: () => unavailable };
  },
  async read(jobId) {
    const ref = jobRef(jobId);
    if (!ref) return null;
    try {
      return parseJob((await getDocFromServer(ref)).data());
    } catch {
      return null;
    }
  },
  discard(jobId) {
    const ref = jobRef(jobId);
    if (ref) void deleteDoc(ref).catch(() => undefined);
  },
};

/**
 * Calls a server flow with the shared resilient caller: offline the request
 * waits for the network, and an answer finished while the app was in the
 * background is read back from Firestore. Throws `AiError`.
 */
export const callFlow = createFlowCaller<SharedFlows>({
  endpoint: (name) => `${API_URL}/api/genkit/${name}`,
  getAuthHeaders: async () => {
    const user = auth.currentUser;
    if (!user) throw new AiError('AUTH_REQUIRED', 'Not signed in', { status: 401 });
    return { Authorization: `Bearer ${await getIdToken(user)}` };
  },
  jobs,
  network,
  newJobId: randomUUID,
});

export { randomUUID as newId };
