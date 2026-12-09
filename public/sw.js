/*
 * SCENARIA service worker: opens the app offline and serves build files from the cache.
 * Hand-written on purpose (no build step). Bump VERSION to drop every cache on the next visit.
 *
 * - Navigations: network first; the last good "/" page is kept as the offline shell.
 * - /_next/static/*: content-hashed, so cache first; only the most recent entries are kept.
 * - The few public files listed in SHELL_FILES: stale-while-revalidate.
 * - Everything else (API route, Firebase, Cloudinary, Google, other origins): not touched.
 */
const VERSION = 'v3';
const SHELL_CACHE = `scenaria-shell-${VERSION}`;
const STATIC_CACHE = `scenaria-static-${VERSION}`;
const CURRENT_CACHES = [SHELL_CACHE, STATIC_CACHE];

const SHELL_FILES = ['/', '/manifest.webmanifest', '/logo.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
const SHELL_PATHS = new Set(SHELL_FILES);

/** Every deploy adds new hashed files: keep about three builds' worth. */
const MAX_STATIC_ENTRIES = 150;

/** `next dev` serves unhashed, changing files: never cache on localhost. */
const IS_LOCAL = ['localhost', '127.0.0.1', '[::1]'].includes(self.location.hostname);

self.addEventListener('install', (event) => {
  if (!IS_LOCAL) {
    event.waitUntil(
      caches
        .open(SHELL_CACHE)
        .then((cache) => cache.addAll(SHELL_FILES.map((path) => new Request(path, { cache: 'reload' })))),
    );
  }
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => !CURRENT_CACHES.includes(name)).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (IS_LOCAL || request.method !== 'GET') return;

  const url = new URL(request.url);
  // Other origins (Firebase, Firestore, Cloudinary, Google) always go to the network.
  if (url.origin !== self.location.origin) return;
  // API calls, React Server Component payloads and partial (media) requests are never cached.
  if (
    url.pathname.startsWith('/api/') ||
    url.searchParams.has('_rsc') ||
    request.headers.has('RSC') ||
    request.headers.has('range')
  ) {
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstShell(event, url));
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(event, STATIC_CACHE, MAX_STATIC_ENTRIES));
  } else if (SHELL_PATHS.has(url.pathname) && !url.search) {
    event.respondWith(staleWhileRevalidate(event, SHELL_CACHE));
  }
});

/** Responses that are safe to store: complete, same-origin and not redirected (Safari rejects those). */
function isCacheable(response) {
  return response.ok && response.type === 'basic' && !response.redirected;
}

async function networkFirstShell(event, url) {
  try {
    const response = await fetch(event.request);
    // The app is a single page: only "/" refreshes the offline shell.
    if (url.pathname === '/' && isCacheable(response)) {
      const copy = response.clone();
      event.waitUntil(caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy)));
    }
    return response;
  } catch (error) {
    const shell = await caches.match('/', { cacheName: SHELL_CACHE });
    if (shell) return shell;
    throw error;
  }
}

async function cacheFirst(event, cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  if (cached) return cached;

  const response = await fetch(event.request);
  if (isCacheable(response)) {
    const copy = response.clone();
    event.waitUntil(cache.put(event.request, copy).then(() => trimCache(cache, maxEntries)));
  }
  return response;
}

async function staleWhileRevalidate(event, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(event.request);
  const update = fetch(event.request).then(async (response) => {
    if (isCacheable(response)) await cache.put(event.request, response.clone());
    return response;
  });
  if (!cached) return update;
  event.waitUntil(update.catch(() => undefined));
  return cached;
}

/** Cache keys come back in insertion order: drop the oldest entries. */
async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  if (excess > 0) await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
}

/** Re-downloads the shell files without dropping the cached copies first (they stay usable offline). */
async function refreshShell() {
  const cache = await caches.open(SHELL_CACHE);
  await Promise.all(
    SHELL_FILES.map(async (path) => {
      try {
        const response = await fetch(path, { cache: 'no-cache' });
        if (isCacheable(response)) await cache.put(path, response);
      } catch {
        // Still offline: keep the cached copy.
      }
    }),
  );
}

self.addEventListener('message', (event) => {
  const type = event.data && event.data.type;
  if (type === 'SKIP_WAITING') self.skipWaiting();
  // Sent by the app when the connection comes back.
  if (type === 'REFRESH_CACHE' && !IS_LOCAL) event.waitUntil(refreshShell());
});
