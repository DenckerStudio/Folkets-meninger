/* Folkets Meninger — minimal offline shell (phase 1 PWA). No build step; keep logic plain JS. */
'use strict';

const CACHE_VERSION = 'fm-offline-v2';
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const OFFLINE_URL = '/offline.html';
const OFFLINE_SHELL_JS = '/offline-shell.js';

const PRECACHE_URLS = [OFFLINE_URL, OFFLINE_SHELL_JS, '/icon-192.png', '/icon-512.png', '/favicon.ico'];

function isSameOrigin(url) {
  try {
    return new URL(url).origin === self.location.origin;
  } catch {
    return false;
  }
}

/** Never store responses for these paths (API, auth, personal, votes metadata). */
function mustNotCachePath(pathname) {
  if (pathname.startsWith('/api/')) return true;
  if (pathname.startsWith('/auth/')) return true;
  if (pathname.startsWith('/stats/')) return true;
  if (pathname.startsWith('/_next/data/')) return true;
  if (pathname.startsWith('/dashboard/min-side')) return true;
  if (pathname.startsWith('/dashboard/admin')) return true;
  if (pathname.startsWith('/profil/')) return true;
  if (pathname === '/sw.js') return true;
  return false;
}

function isCacheableStaticPath(pathname) {
  if (mustNotCachePath(pathname)) return false;
  if (pathname.startsWith('/_next/static/')) return true;
  if (pathname === '/manifest.webmanifest') return true;
  if (pathname === OFFLINE_URL) return true;
  if (pathname === OFFLINE_SHELL_JS) return true;
  if (/^\/icon-\d+(?:-maskable)?\.png$/i.test(pathname)) return true;
  if (pathname === '/favicon.ico' || pathname === '/favicon.svg') return true;
  return false;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key.startsWith('fm-offline-') && key !== STATIC_CACHE) {
              return caches.delete(key);
            }
            return undefined;
          }),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function serveOfflineDocument() {
  const cache = await caches.open(STATIC_CACHE);
  const offline = await cache.match(OFFLINE_URL);
  return offline || Response.error();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (!isSameOrigin(request.url)) return;

  const url = new URL(request.url);

  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        if (!self.navigator.onLine) {
          return serveOfflineDocument();
        }
        try {
          return await fetch(new Request(request, { cache: 'no-store' }));
        } catch {
          return serveOfflineDocument();
        }
      })(),
    );
    return;
  }

  if (mustNotCachePath(url.pathname)) return;

  if (!isCacheableStaticPath(url.pathname)) return;

  event.respondWith(
    caches.open(STATIC_CACHE).then(async (cache) => {
      const cached = await cache.match(request);
      const networkPromise = fetch(request)
        .then((response) => {
          if (response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        })
        .catch(() => undefined);

      if (cached) {
        void networkPromise;
        return cached;
      }

      const network = await networkPromise;
      if (network) return network;
      return Response.error();
    }),
  );
});