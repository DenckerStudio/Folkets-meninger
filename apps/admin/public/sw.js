/* fm-admin service worker — holder seg i sync med lib/admin/notifications/sw-client.ts */
const SHELL_CACHE = 'fm-admin-shell-v1';
const SHELL_URLS = ['/offline'];

const UNSAFE_URL_CHARS = /[\u0000-\u001F\u007F\\]/;

function isAllowedNotificationClickUrl(href, origin) {
  if (href == null || href === '') return false;
  if (typeof href !== 'string') return false;
  const value = href.trim();
  if (!value.startsWith('/')) return false;
  if (value.startsWith('//')) return false;
  if (value.includes('://')) return false;
  if (UNSAFE_URL_CHARS.test(value)) return false;
  try {
    const resolved = new URL(value, origin);
    if (resolved.origin !== origin) return false;
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return false;
    return true;
  } catch {
    return false;
  }
}

function resolveNotificationClickPath(href, origin) {
  if (!isAllowedNotificationClickUrl(href, origin)) {
    return '/dashboard/admin/varsler';
  }
  return href.trim();
}

function parsePushEventPayload(raw, origin) {
  if (raw == null || typeof raw !== 'object') return null;
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  if (!title) return null;
  const data = {};
  if (raw.data != null && typeof raw.data === 'object') {
    if (typeof raw.data.id === 'string') data.id = raw.data.id;
    if (typeof raw.data.type === 'string') data.type = raw.data.type;
    if (raw.data.url === null || typeof raw.data.url === 'string') {
      const url = raw.data.url;
      data.url = isAllowedNotificationClickUrl(url, origin) ? url.trim() : null;
    }
  }
  return { title, data };
}

function notificationTagFromPayload(payload) {
  const type = payload.data.type && String(payload.data.type).trim();
  return type && type.length > 0 ? `fm-admin-${type}` : 'fm-admin-notification';
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then((cache) => cache.addAll(SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/offline');
        if (cached) return cached;
        return caches.match(request);
      }),
    );
  }
});

self.addEventListener('push', (event) => {
  let payload = null;
  try {
    payload = event.data ? parsePushEventPayload(event.data.json(), self.location.origin) : null;
  } catch {
    payload = null;
  }
  if (!payload) {
    payload = { title: 'FM Admin', data: {} };
  }

  const options = {
    body: undefined,
    icon: '/brand/png/app-icon-android-maskable-192.png',
    badge: '/brand/png/symbol-light-512.png',
    tag: notificationTagFromPayload(payload),
    data: payload.data,
    renotify: true,
  };

  event.waitUntil(self.registration.showNotification(payload.title, options));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetPath = resolveNotificationClickPath(event.notification.data?.url, self.location.origin);

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      const absolute = new URL(targetPath, self.location.origin).href;
      for (const client of clients) {
        if (!client.url.startsWith(self.location.origin) || !('focus' in client)) continue;
        await client.focus();
        if ('navigate' in client && typeof client.navigate === 'function') {
          await client.navigate(absolute);
        }
        return;
      }
      if (self.clients.openWindow) {
        await self.clients.openWindow(absolute);
      }
    }),
  );
});