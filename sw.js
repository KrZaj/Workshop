// Nejdřív síť, při výpadku poslední stažená verze. Díky tomu se úpravy projeví hned.
// Network first, last downloaded copy when offline. Updates show up right away.
const CACHE = 'dilna-v1';
const SHELL = ['./', 'apps.json', 'manifest.webmanifest', 'shared/dilna.js', 'shared/fonts/fonts.css',
  'shared/fonts/barlow-latin-400-normal.woff2', 'shared/fonts/barlow-latin-ext-400-normal.woff2',
  'shared/fonts/barlow-latin-600-normal.woff2', 'shared/fonts/barlow-latin-ext-600-normal.woff2',
  'shared/fonts/barlow-condensed-latin-700-normal.woff2', 'shared/fonts/barlow-condensed-latin-ext-700-normal.woff2'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('dilna-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(r);
      if (res.status === 200) { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(r, copy)).catch(() => {})); }
      return res;
    } catch (err) {
      const hit = await caches.match(r, { ignoreSearch: true });
      if (hit) return hit;
      throw err;
    }
  })());
});
