/* Service worker : l'application fonctionne hors ligne et se met à jour quand internet revient.
   Chaque publication change VERSION → le navigateur télécharge la nouvelle version en arrière-plan,
   puis la table de marque propose « Mettre à jour maintenant » (jamais pendant que le chrono tourne). */
const VERSION = '__APP_VERSION__';
const CACHE = 'mqb-' + VERSION;
const CORE = ['./', 'index.html', 'marquoir.html', 'manifest.webmanifest',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png',
  'images/marquoir.jpg', 'images/table.jpg'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith('mqb-') && k !== CACHE).map(k => caches.delete(k)))));
});
self.addEventListener('message', e => { if (e.data === 'skipWaiting') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/sw.js')) return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
