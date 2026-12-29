// Offline copy of the app. Always prefers the newest version when there is a connection.
const NAME = 'app-2', FILES = ['./', 'app.js', 'local.js', 'manifest.webmanifest', 'icon-192.png', 'lib/pdf.min.js', 'lib/pdf.worker.min.js', 'lib/pdf-lib.min.js', 'lib/fflate.js', 'fonts/gabarito.woff2', 'fonts/figtree.woff2'];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES))) });
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const base = new URL('./', location).pathname, rest = u.pathname.slice(base.length);
  if (!u.pathname.startsWith(base) || !['', 'index.html', 'icon-512.png', ...FILES].includes(rest)) return; // leave other sites in this folder alone
  e.respondWith((async () => {
    const c = await caches.open(NAME), key = rest === '' || rest === 'index.html' ? './' : rest; // saved without ?v= so offline always gets the latest
    try { const r = await fetch(e.request.url, {cache: 'no-cache'}); if (r.ok) e.waitUntil(c.put(key, r.clone())); return r } catch (err) { const hit = await c.match(key, {ignoreSearch: true}); if (hit) return hit; throw err }
  })());
});
