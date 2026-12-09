import { useCallback, useMemo, useState } from 'react';

export interface Busy {
  /** True while any key is busy: the public `isTyping`. */
  isBusy: boolean;
  isKeyBusy: (key: string) => boolean;
  /** `setBusy(key, true)` / `setBusy(key, false)`; nested true/false pairs of the same key are counted. */
  setBusy: (key: string, busy: boolean) => void;
  /** A `(busy: boolean) => void` setter bound to `key` (e.g. for `runAsyncAction`). */
  flag: (key: string) => (busy: boolean) => void;
}

/**
 * Busy state as a count per key (data.md D-07): a flow finishing never clears the flag of another flow still running.
 */
export function useBusy(): Busy {
  const [counts, setCounts] = useState<ReadonlyMap<string, number>>(() => new Map());

  const setBusy = useCallback((key: string, busy: boolean) => {
    setCounts((prev) => {
      const current = prev.get(key) ?? 0;
      const next = busy ? current + 1 : Math.max(0, current - 1);
      if (next === current) return prev;
      const copy = new Map(prev);
      if (next === 0) copy.delete(key);
      else copy.set(key, next);
      return copy;
    });
  }, []);

  const flag = useCallback((key: string) => (busy: boolean) => setBusy(key, busy), [setBusy]);

  const isKeyBusy = useCallback((key: string) => (counts.get(key) ?? 0) > 0, [counts]);

  return useMemo(() => ({ isBusy: counts.size > 0, isKeyBusy, setBusy, flag }), [counts, isKeyBusy, setBusy, flag]);
}
