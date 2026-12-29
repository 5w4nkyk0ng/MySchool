// Offline-Betrieb: neueste Version aus dem Netz, sonst (oder nach 3 Sekunden) aus dem Speicher.
const NAME = 'myschool-1';
const DATEIEN = ['./', 'index.html', 'app.css', 'firebase-config.js', 'js/ferien.js', 'js/logik.js', 'js/abgleich.js', 'js/app.js', 'schrift/hanken-grotesk.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(NAME).then((c) => c.addAll(DATEIEN)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((l) => Promise.all(l.filter((n) => n.startsWith('myschool-') && n !== NAME).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), alt = await c.match(e.request, { ignoreSearch: true });
    const netz = fetch(e.request, { cache: 'no-cache' }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (!alt) return netz;
    netz.catch(() => {});
    return Promise.race([netz, new Promise((_, nein) => setTimeout(nein, 3000))]).catch(() => alt);
  })());
});
