const CACHE_NAME = "vaadincreate-offline-v2";
const OFFLINE_HTML = "offline.html";
const SHELL_ASSETS = [
  "offline.html",
  "VAADIN/themes/vaadincreate/styles.css",
  "VAADIN/styles/additional-styles.css",
  "VAADIN/themes/vaadincreate/images/bookstore.png"
];

function toScopedUrl(path) {
  return new URL(path, self.registration.scope).toString();
}

const SHELL_ASSET_URLS = new Set(
  SHELL_ASSETS.map((path) => toScopedUrl(path))
);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(SHELL_ASSETS.map((p) => new Request(toScopedUrl(p), { cache: "reload" })))
    )
  );

  if (typeof event.addRoutes === "function") {
    event.waitUntil(
      event.addRoutes([
        { condition: { requestMethod: "post" }, source: "network" }
      ]).catch((error) => {
        console.warn("Could not register the static POST route; continuing without it.", error);
      })
    );
  }

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const requestUrl = new URL(req.url);
  const scopeUrl = new URL(self.registration.scope);

  if (
    req.method !== "GET" ||
    requestUrl.origin !== scopeUrl.origin ||
    !requestUrl.pathname.startsWith(scopeUrl.pathname)
  ) {
    return;
  }

  if (SHELL_ASSET_URLS.has(req.url)) {
    event.respondWith(
      caches.match(req).then((cached) => cached || fetch(req))
    );
    return;
  }

  if (req.mode !== "navigate") {
    return;
  }

  event.respondWith(
    fetch(req).catch(async () => {
      const cached = await caches.match(toScopedUrl(OFFLINE_HTML));
      return cached || Response.error();
    })
  );
});