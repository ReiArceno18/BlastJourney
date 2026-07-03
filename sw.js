// Increment this version (v1 -> v2) to force an update on all installed PWAs
// Current Build: 1.3.8
const CACHE_NAME = 'digital-data-v1.3.8';
const ASSETS = [
  'index.html',
  'styles.css',
  'utils.js',
  'core.js',
  'render.js',
  'chcode.js',
  'journey.js',
  'charts.js',
  'bcrm.js',
  'penetration.js',
  'app.js',
  'worker.js',
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdn.jsdelivr.net/npm/chart.js',
  'icon.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  // Take control of all pages immediately
  event.waitUntil(self.clients.claim());
  // Delete old versions of the cache when a new service worker takes over
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      );
    })
  );
});

self.addEventListener('fetch', event => {
  // Basic Cache-First strategy
  event.respondWith(
    caches.match(event.request).then(response => response || fetch(event.request))
  );
});