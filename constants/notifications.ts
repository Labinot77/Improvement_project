/**
 * Web Push: the server's PUBLIC key (VAPID). Browsers use it to check that pushes really come
 * from this app. The matching private key exists only as a secret of the send-reminders Edge
 * Function. Changing the pair means every device must turn notifications on again.
 */
export const VAPID_PUBLIC_KEY = "BMob_jXNNIFQ1FfZb76h2K62dudUKtnrrXEOwJznqJPun23cfE8XUmhZx0qYfj9f3-YabHlidxEChSjdjlVxkMA";

/** How often an open app checks for due reminders (it also checks right when one is due) */
export const SYNC_MS = 60_000;
/** A reminder older than this when it's noticed counts as missed (no pop-up, it waits in the centre) */
export const FRESH_MS = 10 * 60_000;
