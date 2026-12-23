import { deleteDoc, doc, getDocFromServer, onSnapshot, type DocumentData } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { parseJob as parseSharedJob, type JobOutcome, type JobWatch } from '../../shared/flowCaller';

/**
 * The browser side of AI jobs (see src/lib/server/aiJobs.ts): the server
 * saves each answer at users/{uid}/aiJobs/{jobId}, so an answer that missed
 * the app (phone locked, app in the background, network cut) is read back
 * from Firestore when the app returns, instead of being lost.
 */

export type { JobOutcome, JobWatch } from '../../shared/flowCaller';

/** Reads a saved job document; null while it is not a finished job. */
export function parseJob(data: DocumentData | undefined): JobOutcome | null {
  return parseSharedJob(data);
}

function jobRef(jobId: string) {
  const uid = auth.currentUser?.uid;
  return uid ? doc(db, 'users', uid, 'aiJobs', jobId) : null;
}

/**
 * Resolves with the job's outcome as soon as the server saves it. Never
 * rejects: resolves null when it cannot watch (signed out, rules not
 * deployed) or when `signal` aborts. Call `stop()` once the answer came
 * another way.
 */
export function watchJob(jobId: string, signal?: AbortSignal): JobWatch {
  const ref = jobRef(jobId);
  if (!ref) return { result: Promise.resolve(null), stop: () => undefined, isUnavailable: () => true };
  let unavailable = false;
  let unsubscribe: () => void = () => undefined;
  let finish: (value: JobOutcome | null) => void = () => undefined;
  const result = new Promise<JobOutcome | null>((resolve) => {
    finish = (value) => {
      unsubscribe();
      signal?.removeEventListener('abort', onAbort);
      resolve(value);
    };
    const onAbort = () => finish(null);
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
}

/** One read from the server (not the cache): the saved outcome, or null. */
export async function readJob(jobId: string): Promise<JobOutcome | null> {
  const ref = jobRef(jobId);
  if (!ref) return null;
  try {
    return parseJob((await getDocFromServer(ref)).data());
  } catch {
    return null;
  }
}

/** The answer was used: its copy is no longer needed (queued while offline). */
export function discardJob(jobId: string): void {
  const ref = jobRef(jobId);
  if (ref) void deleteDoc(ref).catch(() => undefined);
}
