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

/*
 * Reminders (Web Push from the send-reminders function).
 * The app in front shows its own pop-up, so it gets the reminder instead of a system notification
 * (except in Safari, which requires a visible notification for every push). Everything else gets
 * a system notification; the tag (the reminder's id) stops the same one appearing twice.
 */
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Reminder", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const front = windows.find((c) => c.visibilityState === "visible" && c.focused);
      const ua = self.navigator.userAgent;
      const safari = /Safari/.test(ua) && !/Chrome|Chromium|Android|Edg/.test(ua);
      if (front && !safari) {
        front.postMessage({ type: "notification", id: data.id, handedOver: true });
        return;
      }
      windows.forEach((c) => c.postMessage({ type: "notification", id: data.id }));
      await self.registration.showNotification(data.title || "Reminder", {
        body: data.body || "",
        tag: data.id || undefined,
        data: { url: data.url || "/progress", id: data.id },
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-192.png",
        silent: data.silent === true,
        timestamp: data.fireAt ? Date.parse(data.fireAt) : Date.now(),
      });
    })(),
  );
});

// Tapping a notification opens the task (in an open window if there is one) and marks it read
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const { url = "/progress", id } = event.notification.data || {};
  const target = new URL(url, self.location.origin);
  if (id) target.searchParams.set("n", id);
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const open = windows.find((c) => new URL(c.url).origin === self.location.origin);
      if (open) {
        await open.focus();
        open.postMessage({ type: "open", url: target.pathname + target.search });
        return;
      }
      await self.clients.openWindow(target.href);
    })(),
  );
});

// The browser replaced the subscription (keys expired): the app re-saves it next time it opens
self.addEventListener("pushsubscriptionchange", () => {});
