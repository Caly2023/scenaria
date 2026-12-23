import { network } from './network';

/** Past this, the server is taken as out of reach: the write is safe on the device. */
const PATIENCE_MS = 8000;

/**
 * Waits for a Firestore write only as long as it makes sense. Online: until the
 * server accepts it, or refuses it (thrown). Offline, or if the server does not
 * answer: not at all, because the change is already on the device and leaves
 * with the network, while the write's own promise would stay pending until then.
 * `onLateFailure` hears of a refusal that comes once nobody waits any more.
 */
export async function settleWrite(write: Promise<unknown>, onLateFailure?: (error: unknown) => void): Promise<void> {
  let waiting = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const answered = write.then(
    () => undefined,
    (error: unknown) => {
      if (waiting) throw error;
      console.warn('[firestore] a write was refused later', error);
      onLateFailure?.(error);
    },
  );
  try {
    if (network.isOffline()) return;
    await Promise.race([
      answered,
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, PATIENCE_MS);
      }),
    ]);
  } finally {
    waiting = false;
    clearTimeout(timer);
  }
}
