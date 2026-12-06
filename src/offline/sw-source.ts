export const CACHE_PREFIX = "ai-cv-coach-shell-";

/** Short, stable version string from the build's file names and HTML (asset names already carry content hashes). */
export const swVersion = (parts: string[]): string => {
  let hash = 5381;
  for (const part of [...parts].sort()) {
    for (let i = 0; i < part.length; i += 1) hash = ((hash << 5) + hash + part.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
};

/**
 * Source of the service worker. It precaches the app shell, serves assets cache-first, and falls back
 * to the cached index page when navigation fails offline. Cross-origin requests and anything under /api/
 * are never touched, so AI calls always go straight to the network and are never cached.
 */
export const buildServiceWorker = (files: string[], version: string): string => `/* AI CV Coach service worker. Generated at build time: ${version} */
const VERSION = ${JSON.stringify(version)};
const CACHE = ${JSON.stringify(CACHE_PREFIX)} + VERSION;
const FILES = ${JSON.stringify(["./", ...files])};
const scope = self.registration.scope;
const indexUrl = new URL("index.html", scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.all(FILES.map((f) => cache.add(new Request(new URL(f, scope).href, { cache: "reload" })).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(${JSON.stringify(CACHE_PREFIX)}) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(indexUrl, copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match(indexUrl).then((hit) => hit || caches.match(scope))),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined);
          }
          return res;
        }),
    ),
  );
});
`;
