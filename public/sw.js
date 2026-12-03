/*
 * Life Tracker service worker.
 * Deliberately minimal: it never caches pages, API calls or any personal data,
 * so you can't see stale records. It only keeps a small offline page (and the
 * app icon) so opening the app without a connection shows a friendly screen
 * instead of the browser's error.
 */
const CACHE = "tracker-shell-v1";
const SHELL = ["/offline.html", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  // Only full page loads; everything else goes straight to the network as normal
  if (req.mode !== "navigate") return;
  event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
});
