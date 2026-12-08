/** Where a reminder stands: due and not yet delivered · delivered (push or in the app) · came due when nothing could deliver it · recorded while muted */
export type NotificationStatus = "pending" | "delivered" | "missed" | "muted";

/** One entry in the notification centre */
export interface AppNotification {
  id: string;
  kind: "task_reminder" | "test";
  title: string;
  body: string;
  /** In-app link (the task, or its day) */
  url: string;
  fireAt: string;
  status: NotificationStatus;
  deliveredAt: string | null;
  channel: "push" | "in_app" | "system" | null;
  readAt: string | null;
  taskDate: string | null;
}

export interface NotificationSettings {
  /** false = muted: reminders are recorded (notification centre) but not delivered */
  enabled: boolean;
  /** false = no task reminders at all */
  reminders: boolean;
  /** false = in-app only (no browser / push notifications) */
  push: boolean;
  sound: boolean;
  /** Categories whose reminders are recorded silently */
  mutedCategories: string[];
  timeZone: string;
}

export interface UpcomingReminder {
  key: string;
  fireAt: string;
  title: string;
  taskDate: string;
  url: string;
}

/** Everything the app needs after a sync */
export interface NotificationState {
  settings: NotificationSettings;
  items: AppNotification[];
  unread: number;
  upcoming: UpcomingReminder[];
  /** Devices with push turned on */
  pushDevices: number;
}
