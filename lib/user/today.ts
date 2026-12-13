import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";

/** Cookie with the device's IANA time zone, set by <TimeZoneCookie /> in the app shell */
export const TZ_COOKIE = "tz";

/** A time zone Intl understands, else null (cookies can hold anything) */
export function validTimeZone(tz: string | null | undefined): string | null {
  if (!tz || tz.length > 64) return null;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return tz;
  } catch {
    return null;
  }
}

/** "YYYY-MM-DD" for now, in a time zone (the server's own when null) */
export function todayIn(timeZone: string | null): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone ?? undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

/**
 * The device's time zone, from its cookie. Pages use it for "today", so the server (UTC on
 * Vercel) doesn't open on yesterday in the hours after your midnight. Null before the first visit
 * has set the cookie.
 */
export const deviceTimeZone = cache(async () => validTimeZone((await cookies()).get(TZ_COOKIE)?.value));

/** Today on the user's device ("YYYY-MM-DD") */
export const userTodayFromDevice = cache(async () => todayIn(await deviceTimeZone()));
