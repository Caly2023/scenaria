import { useEffect, useState, useSyncExternalStore } from 'react';
import i18n from '../i18n';
import type { SyncStatus, ToastFn } from '../types';
import { stageRegistry } from '../config/stageRegistry';
import { mapPrimitiveToDb } from '../utils/primitiveUtils';
import { errorMessage } from '../utils/actionUtils';
import { updateSubcollectionDoc } from '../services/firebase/repo';
import { registerBeforeSignOut } from '../contexts/AuthContext';
import { PendingWrites } from './pendingWrites';
import { useEvent } from './useEvent';

export const EDIT_DEBOUNCE_MS = 500;

export interface ProjectSync {
  syncStatus: SyncStatus;
  /** Debounced edit of one stage document of `projectId` (`dataOrContent` as a string means `{content}`). */
  handleSubcollectionUpdate: (collName: string, id: string, dataOrContent: string | Record<string, unknown>) => void;
  /** Counts a direct write (add, delete, field change) in `syncStatus` while it is in flight. */
  trackWrite: <T>(promise: Promise<T>) => Promise<T>;
  /** Sends every pending edit now. */
  flush: () => Promise<void>;
}

/**
 * User edits of stage documents (data.md D-03, D-08):
 * - one debounce slot per document, bound to the project the edit was made in;
 * - pending edits are flushed when the project changes, on unmount, when the page is hidden and before sign-out;
 * - a failed write shows a toast with a « Réessayer » action that resends it;
 * - `syncStatus` is derived from what is pending, in flight or failed.
 */
export function useProjectSync(projectId: string | null, addToast: ToastFn): ProjectSync {
  const notifyError = useEvent((error: unknown, retry: () => void) => {
    addToast(errorMessage(error), 'error', { label: i18n.t('notifications.retry'), onClick: retry });
  });

  const [pending] = useState(() => {
    const writes: PendingWrites = new PendingWrites(
      (write) =>
        updateSubcollectionDoc({
          projectId: write.projectId,
          collectionName: write.collectionName,
          docId: write.docId,
          data: write.data,
        }),
      (write, error) => notifyError(error, () => void writes.retry(write)),
      EDIT_DEBOUNCE_MS,
    );
    return writes;
  });

  const syncStatus = useSyncExternalStore(pending.subscribe, pending.getStatus, pending.getStatus);

  // Leaving a project (switch or unmount): send its pending edits now, into that project.
  useEffect(() => {
    if (!projectId) return;
    return () => {
      void pending.flushAll((write) => write.projectId === projectId);
    };
  }, [projectId, pending]);

  // The tab may be killed once hidden (mobile): send everything.
  useEffect(() => {
    const flush = () => void pending.flushAll();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    const unregister = registerBeforeSignOut(() => pending.flushAll());
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
      unregister();
    };
  }, [pending]);

  const handleSubcollectionUpdate = useEvent(
    (collName: string, id: string, dataOrContent: string | Record<string, unknown>) => {
      if (!projectId || !collName || !id) return;
      const raw = typeof dataOrContent === 'string' ? { content: dataOrContent } : dataOrContent;
      const stage = stageRegistry.getByCollection(collName);
      const data = stage ? mapPrimitiveToDb(stage.id, raw) : raw;
      pending.schedule({ projectId, collectionName: collName, docId: id, data });
    },
  );

  const trackWrite = useEvent(<T,>(promise: Promise<T>) => pending.track(promise)) as ProjectSync['trackWrite'];
  const flush = useEvent(() => pending.flushAll());

  return { syncStatus, handleSubcollectionUpdate, trackWrite, flush };
}
