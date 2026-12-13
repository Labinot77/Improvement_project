"use client";

import { createContext, useContext, useSyncExternalStore, type ReactNode } from "react";
import { today as deviceToday } from "@/lib/mics/date";

/*
 * "Today" for anything that renders on both the server and the device.
 *
 * The server runs in UTC, so calling today() while rendering gave a different date there than on
 * the device in the hours after your midnight: the first paint showed the wrong day and React
 * threw the page away and drew it again (hydration error #418). The root layout works out today
 * for your time zone (the `tz` cookie) and passes it here; the first render uses that, so both
 * sides agree, and from then on the device's own date is used.
 */

const TodayContext = createContext<string | null>(null);

export function TodayProvider({ today, children }: { today: string; children: ReactNode }) {
  return <TodayContext.Provider value={today}>{children}</TodayContext.Provider>;
}

const noop = () => () => {};

/** Today as "YYYY-MM-DD": the server's value for your time zone while hydrating, then the device's */
export function useToday(): string {
  const fromServer = useContext(TodayContext);
  const hydrated = useSyncExternalStore(noop, () => true, () => false);
  return hydrated || !fromServer ? deviceToday() : fromServer;
}

/** Today as a Date (local noon), for date maths that would otherwise use `new Date()` while rendering */
export function useTodayDate(): Date {
  return new Date(`${useToday()}T12:00:00`);
}
