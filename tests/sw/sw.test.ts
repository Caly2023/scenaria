import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';

const SOURCE = readFileSync(fileURLToPath(new URL('../../public/sw.js', import.meta.url)), 'utf8');
const ORIGIN = 'https://scenaria.example';

type Listener = (event: unknown) => void;
type RequestLike = { url: string; method: string; mode: string; headers: Headers };

const keyOf = (input: string | { url: string }, origin: string) =>
  new URL(typeof input === 'string' ? input : input.url, origin).href;

/** A response as the browser hands it to a worker: same-origin ("basic"), optionally redirected. */
function networkResponse(body: string, init: { status?: number; redirected?: boolean; type?: string } = {}) {
  const response = new Response(body, { status: init.status ?? 200 });
  Object.defineProperty(response, 'type', { value: init.type ?? 'basic' });
  Object.defineProperty(response, 'redirected', { value: init.redirected ?? false });
  return response;
}

function createWorker(origin = ORIGIN) {
  const listeners = new Map<string, Listener>();
  const stores = new Map<string, Map<string, Response>>();
  const network = { online: true, calls: [] as string[], respond: (url: string) => networkResponse(`net:${url}`) };

  const fetchImpl = async (input: string | { url: string }) => {
    const url = keyOf(input, origin);
    network.calls.push(url);
    if (!network.online) throw new TypeError('Failed to fetch');
    return network.respond(url);
  };

  const openStore = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name)!;
    return {
      match: async (req: string | { url: string }) => store.get(keyOf(req, origin))?.clone(),
      put: async (req: string | { url: string }, res: Response) => {
        const key = keyOf(req, origin);
        store.delete(key);
        store.set(key, res);
      },
      keys: async () => [...store.keys()].map((url) => ({ url })),
      delete: async (req: string | { url: string }) => store.delete(keyOf(req, origin)),
      addAll: async (reqs: { url: string }[]) => {
        for (const req of reqs) {
          const res = await fetchImpl(req);
          if (!res.ok) throw new TypeError('addAll failed');
          store.set(keyOf(req, origin), res);
        }
      },
    };
  };

  const caches = {
    open: async (name: string) => openStore(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (req: string | { url: string }, options: { cacheName: string }) =>
      stores.get(options.cacheName)?.get(keyOf(req, origin))?.clone(),
  };

  class WorkerRequest extends Request {
    constructor(input: string, init?: RequestInit) {
      super(new URL(input, origin).href, init);
    }
  }

  const self = {
    location: new URL(origin),
    addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    skipWaiting: () => undefined,
    clients: { claim: async () => undefined },
  };

  vm.runInNewContext(SOURCE, { self, caches, fetch: fetchImpl, Request: WorkerRequest, URL, Headers, console });

  const extendable = () => {
    const pending: Promise<unknown>[] = [];
    return { pending, waitUntil: (p: Promise<unknown>) => void pending.push(p) };
  };

  return {
    network,
    stores,
    async lifecycle(type: 'install' | 'activate') {
      const event = extendable();
      listeners.get(type)!(event);
      await Promise.all(event.pending);
    },
    async message(type: string) {
      const event = { ...extendable(), data: { type } };
      listeners.get('message')!(event);
      await Promise.all(event.pending);
    },
    /** Dispatches a fetch event. Returns null when the worker lets the browser handle it. */
    async fetch(path: string, init: { mode?: string; method?: string; headers?: Record<string, string> } = {}) {
      const request: RequestLike = {
        url: new URL(path, origin).href,
        method: init.method ?? 'GET',
        mode: init.mode ?? 'cors',
        headers: new Headers(init.headers),
      };
      let response: Promise<Response> | null = null;
      const event = { ...extendable(), request, respondWith: (p: Promise<Response>) => (response = p) };
      listeners.get('fetch')!(event);
      if (!response) return null;
      const result = await (response as Promise<Response>);
      await Promise.all(event.pending);
      return result;
    },
    cached(cacheName: string) {
      return [...(stores.get(cacheName)?.keys() ?? [])].map((url) => url.replace(origin, ''));
    },
  };
}

describe('service worker', () => {
  let sw: ReturnType<typeof createWorker>;

  beforeEach(async () => {
    sw = createWorker();
    await sw.lifecycle('install');
    await sw.lifecycle('activate');
    sw.network.calls.length = 0;
  });

  it('precaches the shell at install', () => {
    expect(sw.cached('scenaria-shell-v3')).toEqual([
      '/',
      '/manifest.webmanifest',
      '/logo.png',
      '/icon-192.png',
      '/icon-512.png',
      '/apple-touch-icon.png',
    ]);
  });

  it('leaves other origins, the API route, RSC payloads and non-GET requests to the network', async () => {
    expect(await sw.fetch('https://firestore.googleapis.com/v1/projects/x')).toBeNull();
    expect(await sw.fetch('https://www.googleapis.com/identitytoolkit/v3/relyingparty/getProjectConfig')).toBeNull();
    expect(await sw.fetch('https://res.cloudinary.com/demo/image/upload/a.png')).toBeNull();
    expect(await sw.fetch('/api/genkit/scriptDoctor')).toBeNull();
    expect(await sw.fetch('/?_rsc=abc')).toBeNull();
    expect(await sw.fetch('/', { headers: { RSC: '1' } })).toBeNull();
    expect(await sw.fetch('/logo.png', { method: 'POST' })).toBeNull();
    expect(await sw.fetch('/robots.txt')).toBeNull();
  });

  it('serves navigations from the network and keeps "/" as the offline shell', async () => {
    sw.network.respond = (url) => networkResponse(`fresh ${url}`);
    const online = await sw.fetch('/?utm=x', { mode: 'navigate' });
    expect(await online!.text()).toBe(`fresh ${ORIGIN}/?utm=x`);
    expect(sw.cached('scenaria-shell-v3')).not.toContain('/?utm=x');

    await sw.fetch('/', { mode: 'navigate' });
    sw.network.online = false;
    const offline = await sw.fetch('/projects/42', { mode: 'navigate' });
    expect(await offline!.text()).toBe(`fresh ${ORIGIN}/`);
  });

  it('does not store redirected or failed navigations', async () => {
    sw.network.respond = () => networkResponse('redirected', { redirected: true });
    await sw.fetch('/', { mode: 'navigate' });
    sw.network.respond = () => networkResponse('boom', { status: 500 });
    await sw.fetch('/', { mode: 'navigate' });
    sw.network.online = false;
    const offline = await sw.fetch('/', { mode: 'navigate' });
    expect(await offline!.text()).toBe(`net:${ORIGIN}/`);
  });

  it('serves hashed build files cache-first and keeps only the most recent ones', async () => {
    const first = await sw.fetch('/_next/static/chunks/a.js');
    expect(await first!.text()).toBe(`net:${ORIGIN}/_next/static/chunks/a.js`);
    sw.network.online = false;
    const again = await sw.fetch('/_next/static/chunks/a.js');
    expect(await again!.text()).toBe(`net:${ORIGIN}/_next/static/chunks/a.js`);

    sw.network.online = true;
    for (let i = 0; i < 160; i++) await sw.fetch(`/_next/static/chunks/${i}.js`);
    const kept = sw.cached('scenaria-static-v3');
    expect(kept).toHaveLength(150);
    expect(kept).not.toContain('/_next/static/chunks/a.js');
    expect(kept.at(-1)).toBe('/_next/static/chunks/159.js');
  });

  it('serves shell files from the cache and refreshes them in the background', async () => {
    sw.network.respond = (url) => networkResponse(`v2 ${url}`);
    const stale = await sw.fetch('/logo.png');
    expect(await stale!.text()).toBe(`net:${ORIGIN}/logo.png`);
    const fresh = await sw.fetch('/logo.png');
    expect(await fresh!.text()).toBe(`v2 ${ORIGIN}/logo.png`);
  });

  it('drops caches from older versions on activate', async () => {
    const old = createWorker();
    old.stores.set('scenaria-v2', new Map([[`${ORIGIN}/old.js`, networkResponse('old')]]));
    await old.lifecycle('install');
    await old.lifecycle('activate');
    expect([...old.stores.keys()]).toEqual(['scenaria-shell-v3']);
  });

  it('REFRESH_CACHE refreshes the shell without losing it when still offline', async () => {
    sw.network.online = false;
    await sw.message('REFRESH_CACHE');
    expect(sw.cached('scenaria-shell-v3')).toHaveLength(6);

    sw.network.online = true;
    sw.network.respond = (url) => networkResponse(`new ${url}`);
    await sw.message('REFRESH_CACHE');
    sw.network.online = false;
    const shell = await sw.fetch('/', { mode: 'navigate' });
    expect(await shell!.text()).toBe(`new ${ORIGIN}/`);
  });

  it('caches nothing on localhost (next dev)', async () => {
    const local = createWorker('http://localhost:3000');
    await local.lifecycle('install');
    expect(local.stores.size).toBe(0);
    expect(await local.fetch('/_next/static/chunks/a.js')).toBeNull();
    expect(await local.fetch('/', { mode: 'navigate' })).toBeNull();
  });
});
