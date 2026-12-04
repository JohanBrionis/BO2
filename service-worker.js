const CACHE_NAME = 'ultima-guardia-static-v4';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './src/main.js',
  './src/style.css',
  './vendor/three.module.js.gz',
  './assets/images/terminal-nocturna.webp',
  './assets/images/app-icon.svg',
  './assets/images/app-icon-192.png',
  './assets/images/app-icon-512.png',
  './assets/textures/asphalt.svg',
  './assets/textures/concrete.svg',
  './assets/textures/oxidized-metal.svg',
  './assets/textures/bus-paint.svg',
  './assets/sprites/dust.svg',
  './assets/sprites/impact.svg',
  './assets/sprites/muzzle-flash.svg',
  './assets/sprites/ember.svg',
  './assets/sprites/fog-wisp.svg',
  './assets/sprites/station-sign.svg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ultima-guardia-') && key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(caches.match(request).then(cached => {
    if (cached) return cached;
    return fetch(request).then(response => {
      if (response.ok) caches.open(CACHE_NAME).then(cache => cache.put(request, response.clone()));
      return response;
    }).catch(() => request.mode === 'navigate' ? caches.match('./index.html') : Response.error());
  }));
});
