// Offline copy. Uses the newest version when there is a connection. Uploaded PDFs are not in here; they stay in the browser's own storage.
const NAME = 'samplex-3', FILES = ['export.js', 'lib/pdf-lib.min.js', 'lib/fontkit.umd.min.js', 'fonts/DejaVuSansCondensed.ttf', 'fonts/DejaVuSansCondensed-Bold.ttf', './', 'style.css', 'app.js', 'detect.js', 'site.js', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'fonts/archivo.woff2', 'manifest.webmanifest', 'icon-192.png'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('samplex-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME), key = e.request.mode === 'navigate' ? './' : e.request;
    try { const r = await fetch(u.href, { cache: 'no-cache' }); if (r.ok) e.waitUntil(c.put(key, r.clone())); return r } catch (err) { const hit = await c.match(key, { ignoreSearch: true }); if (hit) return hit; throw err }
  })());
});
