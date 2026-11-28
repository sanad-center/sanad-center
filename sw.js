const CACHE = 'sanad-20261128r41';
const DATA_CACHE = 'sanad-data-v1';
const ASSETS = [
  './',
  './index.html',
  './styles.css?v=20261128r4',
  './app.js?v=20261128r4',
  './logo.png',
  './favicon.png',
  './manifest.json',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;

  // Supabase REST reads: network first, cached copy when offline
  if (url.hostname.endsWith('.supabase.co') && url.pathname.indexOf('/rest/v1/') === 0) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(DATA_CACHE).then((c) => c.put(e.request, copy)); }
          return res;
        })
        .catch(() => caches.match(e.request).then((hit) => hit || new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } })))
    );
    return;
  }

  if (url.origin !== location.origin) return;

  // Navigations: network first, cache fallback (never serve a stale shell)
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // Static assets: cache first (URLs are versioned, so a hit is always the right build), then network + store
  e.respondWith(
    caches.match(e.request).then(
      (hit) =>
        hit ||
        fetch(e.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
    )
  );
});
