const CACHE = 'vt-cache-v11';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './favicon.png',
  './mammoth.min.js'
];
const assetURLs = new Set(ASSETS.map(path => new URL(path, self.location.href).href));

function validPage(response) {
  return response.status === 200 && !response.redirected &&
    response.headers.get('content-type')?.includes('text/html');
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const page = await fetch('./index.html', { cache: 'reload' });
    if (!validPage(page)) throw new Error('Invalid offline page');
    await cache.addAll(ASSETS.slice(2));
    await cache.put('./index.html', page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => /^vt-cache-v\d+$/.test(k) && k !== CACHE)
      .map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  url.search = '';
  url.hash = '';
  if (!assetURLs.has(url.href)) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      let response;
      try {
        response = await fetch(req, { cache: 'no-cache' });
        if (validPage(response)) {
          try {
            const cache = await caches.open(CACHE);
            await cache.put('./index.html', response.clone());
          } catch {} // Keep the online app usable when storage is full.
          return response;
        }
      } catch {}
      return await caches.match('./index.html', { cacheName: CACHE }) ||
        response || Response.error();
    })());
    return;
  }

  event.respondWith(caches.match(req, { cacheName: CACHE }).then(hit => hit || fetch(req)));
});
