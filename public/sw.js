// Service worker: makes the app installable (so it appears in the phone's Share menu)
// and lets it open without a network. Network first, so a working connection always
// gets the latest version; the cached copy is used only when offline.
const CACHE = 'pkb-shell-v8';
const SHELL = ['./', 'index.html', 'style.css', 'rules.js', 'i18n.js', 'answer.js', 'samples.js', 'app.js',
  'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.includes('/api/') || url.pathname.endsWith('/health')) return; // never cache answers
  // Only app files are cached. A shared SMS arrives in the address (?text=...), so
  // addresses with anything but a version number are never stored.
  const cacheable = url.search === '' || /^\?v=\d+$/.test(url.search);
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && cacheable) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {}); }
        return res;
      })
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === 'navigate' ? caches.match('index.html') : undefined))
        .then((hit) => hit || Response.error())),
  );
});
