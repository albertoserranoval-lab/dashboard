// Service worker de fōlio.
// Código: primero la red (así las actualizaciones llegan solas) y la caché si no hay conexión.
// Recursos estáticos: la caché responde al momento y se renueva en segundo plano.
const VERSION = 'folio-v1.2.0';
const FILES = [
  './', './index.html', './manifest.json', './css/styles.css',
  './js/boot.js', './js/app.bundle.js',
  './assets/fonts/inter-regular.woff', './assets/fonts/inter-medium.woff', './assets/fonts/inter-semibold.woff', './assets/fonts/inter-bold.woff', './assets/fonts/cardo-italic.woff',
  './assets/logo/folio-logo-on-light.svg', './assets/logo/folio-logo-on-dark.svg', './assets/logo/folio-symbol-on-light.svg',
  './assets/images/empty-tasks.svg', './assets/images/empty-subjects.svg', './assets/images/empty-stats.svg',
  './assets/images/empty-time.svg', './assets/images/empty-reviews.svg',
  './assets/icons/favicon.ico', './assets/icons/favicon.svg', './assets/icons/favicon-32.png',
  './assets/icons/apple-touch-icon.png', './assets/icons/icon-192.png', './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-192.png', './assets/icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(VERSION)
      .then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // Solo se borran cachés propias: otros proyectos pueden compartir el dominio de GitHub Pages.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('folio-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function fromNetwork(request) {
  const response = await fetch(request, { cache: 'no-cache' });
  if (response.ok) {
    const cache = await caches.open(VERSION);
    await cache.put(request, response.clone());
  }
  return response;
}

const fromCache = async (request) => {
  const cache = await caches.open(VERSION);
  return (await cache.match(request, { ignoreSearch: true })) ||
    (request.mode === 'navigate' ? cache.match('./index.html') : undefined);
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;

  if (url.pathname.includes('/assets/')) {
    const update = fromNetwork(request).catch(() => undefined);
    event.waitUntil(update);
    event.respondWith(fromCache(request).then((hit) => hit || update.then((r) => r || Response.error())));
    return;
  }

  const network = fromNetwork(request);
  event.waitUntil(network.catch(() => undefined));
  event.respondWith((async () => {
    // Con mala cobertura no se espera indefinidamente a la red.
    const slow = new Promise((resolve) => setTimeout(resolve, 4000));
    const first = await Promise.race([network.catch(() => undefined), slow]);
    if (first && first.status < 500) return first;
    return (await fromCache(request)) || network;
  })());
});
