// App shell works offline; scores are always fetched live (never cached).
const CACHE = 'gameday-v20';
const PAGES = ['home', 'league', 'game', 'team', 'upcoming', 'highlights', 'news', 'search', 'favorites', 'talk'].map((p) => `js/pages/${p}.js`);
const SHELL = ['./', 'index.html', 'styles.css', 'js/app.js', 'js/espn.js', 'js/store.js', 'js/ui.js', 'js/data.js', 'js/talk.js', 'js/clips.js', 'js/assistant.js', 'js/reorder.js', ...PAGES, 'privacy.html', 'contact.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/espn/') || url.pathname.startsWith('/api/')) return;
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
