/**
 * How a reminder looks as a system notification when the app is open but not in front (it shows
 * the notification itself). Same as reminderOptions() in public/sw.js, which handles pushes and
 * the "Mark done" button; keep the two in step.
 */
export function reminderNotificationOptions(n: { id: string; body: string; url: string; kind: string; fireAt: string }, sound: boolean): NotificationOptions {
  const task = n.kind !== "test";
  return {
    body: n.body,
    tag: n.id,
    data: { url: n.url, id: n.id, kind: n.kind },
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    silent: !sound,
    // Not in the DOM typings yet, but supported where it matters (Chrome, Android)
    ...({
      renotify: true,
      vibrate: sound ? [70, 50, 140] : undefined,
      timestamp: Date.parse(n.fireAt),
      actions: task ? [{ action: "done", title: "✓ Mark done" }, { action: "open", title: "Open" }] : [{ action: "open", title: "Open" }],
    } as object),
  };
}
