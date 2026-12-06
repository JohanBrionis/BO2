const CACHE_NAME = 'ultima-guardia-static-v10';
const APP_SHELL = [
  './index.html',
  './manifest.webmanifest',
  './tools/benchmark.html',
  './tools/benchmark.js',
  './src/main.js',
  './src/style.css',
  './src/core/audio.js',
  './src/core/input.js',
  './src/core/loop.js',
  './src/core/settings.js',
  './src/ai/navigation.js',
  './src/ai/horde.js',
  './src/data/rules.js',
  './src/data/weapons.js',
  './src/gameplay/arena.js',
  './src/gameplay/checkpoint.js',
  './src/gameplay/session.js',
  './src/render/quality.js',
  './src/render/scene.js',
  './src/render/world.js',
  './src/render/meshes.js',
  './src/render/arsenal.js',
  './src/render/weapon-designs.js',
  './src/render/infectados.js',
  './src/render/blood.js',
  './src/render/fixtures.js',
  './src/render/bench-asset.js',
  './src/ui/capture.js',
  './src/ui/utility.css',
  './src/ui/screens.js',
  './vendor/three.module.js',
  './assets/images/terminal-nocturna.webp',
  './assets/images/terminal-vertical.webp',
  './assets/models/banco-anden-data.js',
  './assets/models/guardias.bin',
  './assets/models/infectados-atlas.webp',
  './assets/models/manos-turno.glb',
  './assets/textures/arsenal-atlas.webp',
  './assets/textures/falla-basaltica.webp',
  './assets/textures/muros-terminal.webp',
  './assets/textures/pista-cuarteada.webp',
  './assets/textures/taller-atlas.webp',
  './assets/images/app-icon.svg',
  './assets/images/app-icon-192.png',
  './assets/images/app-icon-512.png',
  './assets/textures/asphalt.svg',
  './assets/textures/concrete.svg',
  './assets/textures/oxidized-metal.svg',
  './assets/textures/asfalto-grava.webp',
  './assets/textures/hormigon-humedo.webp',
  './assets/textures/acero-oxidado.webp',
  './assets/sprites/muzzle-flash.svg',
  './assets/sprites/ember.svg',
  './assets/sprites/fog-wisp.svg'
];
const ROOT = new URL('./', self.location.href);
const FILES = new Set(APP_SHELL.map(path => new URL(path, ROOT).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => {
    const requests = APP_SHELL.map(path => new Request(new URL(path, ROOT), { cache: 'reload' }));
    return cache.addAll(requests);
  }));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('ultima-guardia-static-') && key !== CACHE_NAME)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== ROOT.origin) return;
  const isEntry = request.mode === 'navigate' &&
    (url.pathname === ROOT.pathname || url.pathname === new URL('./index.html', ROOT).pathname);
  if (!isEntry && !FILES.has(url.href)) return;
  const file = isEntry ? new URL('./index.html', ROOT).href : request;
  event.respondWith(caches.open(CACHE_NAME).then(cache => cache.match(file))
    .then(cached => cached || fetch(request)));
});
