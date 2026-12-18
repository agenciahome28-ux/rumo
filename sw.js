// Guarda o app no celular para funcionar sem internet.
// Ao publicar uma nova versão, aumente o número abaixo.
const VERSION = 'rumo-v10';
const FILES = [
  './',
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'js/app.js',
  'js/analytics.js',
  'js/cloud.js',
  'js/firebase-config.js',
  'js/vendor/firebase.js',
  'js/engine.js',
  'js/format.js',
  'js/gpx.js',
  'js/phrases.js',
  'js/store.js',
  'js/templates.js',
  'js/tracker.js',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'brand/final/logo-branco.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Abre na hora com o que está guardado (funciona sem sinal) e, se houver
// internet, atualiza a cópia guardada em segundo plano para a próxima abertura.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(e.request, { ignoreSearch: true });
      const network = fetch(e.request)
        .then((res) => {
          if (res.ok) cache.put(e.request, res.clone());
          return res;
        })
        .catch(() => null);
      if (cached) {
        e.waitUntil(network);
        return cached;
      }
      return (await network) || (await cache.match('index.html')) || Response.error();
    })
  );
});
