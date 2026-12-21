const CACHE = 'biometrik-v1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const TW = 'https://cdn.tailwindcss.com/3.4.17';

self.addEventListener('install', e => e.waitUntil(
  caches.open(CACHE).then(async c => {
    await c.addAll(FILES);
    await c.put(TW, await fetch(TW, { mode: 'no-cors' }));
  }).then(() => self.skipWaiting())
));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('biometrik-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim())
));

// Jaringan dulu, cache saat offline
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(fetch(e.request).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
