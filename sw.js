/* Quiet Square service worker — caches the app shell so it opens offline.
   It deliberately does not pre-cache the ~99 MB Stockfish WASM; the browser's
   HTTP cache handles that separately once downloaded. */
const CACHE = 'quiet-square-shell-v2';
const SHELL = [
  './',
  './index.html',
  './app.js',
  './engine-config.js',
  './manifest.json'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Cache-first for app shell
  if (url.origin === location.origin && SHELL.some(p => url.pathname.endsWith(p.replace('./', '')) || url.pathname === '/' + p.replace('./', ''))) {
    event.respondWith(
      caches.match(req).then(hit => hit || fetch(req).then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
        return res;
      }))
    );
    return;
  }
  // Network-first for engine files and icons, falling back to cache
  event.respondWith(
    fetch(req).then(res => {
      if (res && res.ok && url.origin === location.origin) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match(req))
  );
});