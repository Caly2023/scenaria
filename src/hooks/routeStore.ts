import { parseRoute, type Route } from '../config/routes';

/**
 * The location hash as an external store: it is the single source of truth for (projectId, stage).
 * `history.pushState` does not fire `hashchange`, so code that changes the URL that way calls `notifyRouteChange`.
 */
const listeners = new Set<() => void>();
let lastHash: string | null = null;
let lastRoute: Route = { projectId: null, stage: null };

export function subscribeRoute(listener: () => void): () => void {
  if (listeners.size === 0) {
    window.addEventListener('hashchange', notifyRouteChange);
    window.addEventListener('popstate', notifyRouteChange);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener('hashchange', notifyRouteChange);
      window.removeEventListener('popstate', notifyRouteChange);
    }
  };
}

/** Same object while the hash is unchanged (useSyncExternalStore snapshot). */
export function getRoute(): Route {
  const hash = typeof window === 'undefined' ? '' : window.location.hash;
  if (hash !== lastHash) {
    lastHash = hash;
    const next = parseRoute(hash);
    if (next.projectId !== lastRoute.projectId || next.stage !== lastRoute.stage) lastRoute = next;
  }
  return lastRoute;
}

export function notifyRouteChange(): void {
  listeners.forEach((listener) => listener());
}
