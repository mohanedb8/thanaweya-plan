/* Service worker for «خطة الثانوية».
   The whole app is one HTML file plus four icons and a manifest, so the shell is small and
   everything can live in the cache. Navigations go to the network first, so a new build lands
   the next time the app opens with a connection; anything offline falls back to the cache. */
const VERSION = 'app-202612210935';
const SHELL = [
    './',
    './index.html',
    './manifest.webmanifest',
    './icon-192.png',
    './icon-512.png',
    './icon-maskable-512.png',
    './apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(VERSION).then((cache) => cache.addAll(SHELL).catch(() => undefined)).then(() => self.skipWaiting()),
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
            .then(() => self.clients.claim()),
    );
});

/* A slow network must not hold the app: after the timeout the cached shell answers, and the
   fresh copy still lands in the cache for next time. */
function fetchWithTimeout(req, ms) {
    const network = fetch(req, { cache: 'no-store' }).then((res) => {
        const copy = res.clone();
        caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
        return res;
    });
    const timeout = new Promise((resolve) => setTimeout(resolve, ms));
    return Promise.race([network, timeout])
        .then((winner) => winner || caches.match(req).then((hit) => hit || caches.match('./index.html')).then((hit) => hit || Response.error()))
        .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')).then((hit) => hit || Response.error()));
}

self.addEventListener('message', (event) => {
    if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
    const req = event.request;
    if (req.method !== 'GET') return;
    const url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    if (req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html')) {
        event.respondWith(
            fetchWithTimeout(req, 3500)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
                    return res;
                })
                .catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html')).then((hit) => hit || Response.error())),
        );
        return;
    }

    event.respondWith(
        caches.match(req).then((hit) => {
            if (hit) return hit;
            return fetch(req)
                .then((res) => {
                    const copy = res.clone();
                    caches.open(VERSION).then((cache) => cache.put(req, copy)).catch(() => undefined);
                    return res;
                })
                .catch(() => Response.error());
        }),
    );
});
