// Offline copy. Uses the newest version when there is a connection.
const NAME = 'history-3', FILES = ['./', 'style.css', 'data.js', 'complaints-1.js', 'complaints-2.js', 'hpi.js', 'app.js', 'manifest.webmanifest', 'icon-192.png', 'fonts/atkinson.woff2'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('history-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), key = e.request.mode === 'navigate' ? './' : e.request;
    try { const r = await fetch(e.request); if (r.ok) e.waitUntil(c.put(key, r.clone())); return r } catch (err) { const hit = await c.match(key, {ignoreSearch: true}); if (hit) return hit; throw err }
  })());
});
