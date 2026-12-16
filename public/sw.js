/* Side by Side Booth service worker.
 * - Makes the app installable and lets the booth open offline (Together mode works fully offline).
 * - Never caches API responses, so photos from shared booths are never stored here.
 * - Shows booth news (your person finished, your strip is ready) even when the site is closed.
 */
const VERSION = "sbs-v2";
const LOCAL =
  self.location.hostname === "localhost" ||
  self.location.hostname === "127.0.0.1";
const SHELL = ["/", "/booth", "/poses", "/offline"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (LOCAL || req.method !== "GET" || url.origin !== self.location.origin)
    return;
  // Private data and shared booths always go to the network.
  if (
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/s/") ||
    url.pathname.startsWith("/admin")
  )
    return;

  // Static build assets: cache first (their names change whenever content changes).
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/pwa-icon/")
  ) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages: network first, fall back to cache, then to the offline page.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() =>
          caches.match(req).then((hit) => hit || caches.match("/offline")),
        ),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  const url =
    typeof data.url === "string" && data.url.startsWith("/")
      ? data.url
      : "/notifications";
  event.waitUntil(
    self.registration.showNotification(data.title || "Side by Side Booth", {
      body: data.body || "",
      icon: "/pwa-icon/192",
      badge: "/pwa-icon/192",
      tag: url,
      data: { url },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/",
    self.location.origin,
  ).href;
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        const same = list.find((c) => c.url === target);
        return same ? same.focus() : self.clients.openWindow(target);
      }),
  );
});
