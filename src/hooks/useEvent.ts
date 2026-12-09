import { useCallback, useInsertionEffect, useRef } from 'react';

/**
 * A callback whose identity never changes and which always runs the latest `handler` (the "ref-backed useEvent"
 * pattern). Use it for actions put in context, so consumers never re-render because an action was recreated.
 * Do not call the returned function during render.
 */
export function useEvent<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  const ref = useRef(handler);
  useInsertionEffect(() => {
    ref.current = handler;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}
