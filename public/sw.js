/* Evac service worker: after the first visit the site opens and plays with no internet.
 *  - The page itself: network first (so updates arrive), the saved copy when offline.
 *  - Files of this site (scripts, towns, audio, art): saved the first time they are used, then served from the
 *    saved copy. Anything from another website (maps, weather, accounts) is never touched.
 */
const VERSION = 'evac-sw-1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      try {
        const res = await fetch('./index.html', { cache: 'reload' });
        const html = await res.clone().text();
        await cache.put('./index.html', res);
        // The scripts and styles the page asks for, so the first offline reload already works.
        const urls = [];
        const re = new RegExp('(?:src|href)="(\\./[^"]+)"', 'g');
        let m;
        while ((m = re.exec(html))) urls.push(m[1]);
        await Promise.all(urls.map((u) => cache.add(u).catch(() => undefined)));
      } catch (e) {
        /* installing offline-ready is best effort */
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // other websites: leave alone
  if (url.pathname.startsWith('/osmapi')) return;
  if (req.headers.has('range')) return; // audio seeking: let the network answer

  if (req.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(VERSION);
        try {
          const res = await fetch(req);
          if (res.ok) cache.put('./index.html', res.clone());
          return res;
        } catch (e) {
          return (await cache.match('./index.html')) || Response.error();
        }
      })(),
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(req);
      if (hit) {
        // Quietly refresh unhashed files so a changed town or string arrives next time.
        if (!url.pathname.includes('/assets/')) fetch(req).then((r) => r.ok && cache.put(req, r)).catch(() => undefined);
        return hit;
      }
      try {
        const res = await fetch(req);
        if (res.ok) cache.put(req, res.clone());
        return res;
      } catch (e) {
        return Response.error();
      }
    })(),
  );
});
