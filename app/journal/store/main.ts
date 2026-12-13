import "server-only";

import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/mics/date";
import type { JournalEntry, JournalFormValues, Mood } from "@/types/journal";

type Row = {
  id: string;
  date: string;
  mood: Mood;
  prompt: string;
  content: string;
  created_at: string;
  updated_at: string;
};

// DB row -> JournalEntry
export const toEntry = (r: Row): JournalEntry => ({
  id: r.id,
  date: r.date,
  mood: r.mood,
  prompt: r.prompt,
  content: r.content,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

/** Entries loaded up front. Filtering, search and paging then happen in the browser. */
export const LIST_LIMIT = 1000;

/** Newest entries (up to LIST_LIMIT) and how many there are in all */
export async function getEntries(): Promise<{ entries: JournalEntry[]; total: number }> {
  const supabase = await createClient();
  const { data, count, error } = await supabase
    .from("journal_entries")
    .select("*", { count: "exact" })
    .order("date", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(error.message);
  return { entries: (data as Row[]).map(toEntry), total: count ?? data.length };
}

/** The next batch of entries older than `before` (YYYY-MM-DD), for very long journals */
export async function getEntriesBefore(before: string): Promise<JournalEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("journal_entries").select("*").lt("date", before).order("date", { ascending: false }).limit(LIST_LIMIT);
  if (error) throw new Error(error.message);
  return (data as Row[]).map(toEntry);
}

// Light summary of recent entries (date + mood) for streaks and charts
export async function getJournalMeta(days = 90) {
  const supabase = await createClient();
  const d = new Date();
  d.setDate(d.getDate() - days);
  const [recent, all] = await Promise.all([
    supabase.from("journal_entries").select("id, date, mood").gte("date", formatDate(d)).order("date"),
    supabase.from("journal_entries").select("id", { count: "exact", head: true }),
  ]);
  if (recent.error) throw new Error(recent.error.message);
  return {
    recent: recent.data as { id: string; date: string; mood: Mood }[],
    total: all.count ?? 0,
  };
}

// Full entries between two dates (inclusive), for the week strip
export async function getEntriesBetween(from: string, to: string): Promise<JournalEntry[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("journal_entries").select("*").gte("date", from).lte("date", to);
  if (error) throw new Error(error.message);
  return (data as Row[]).map(toEntry);
}


// Insert, or update when an id is given
export async function upsertEntry(id: string | null, values: JournalFormValues) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("You need to be signed in.");

  // Only the form's own fields (never whatever else the request carried)
  const row = { date: values.date, mood: values.mood, prompt: values.prompt, content: values.content };
  if (id) {
    const { data, error } = await supabase.from("journal_entries").update(row).eq("id", id).eq("user_id", user.id).select("id");
    if (error) throw new Error(friendly(error));
    if (!data?.length) throw new Error("That entry no longer exists.");
  } else {
    const { error } = await supabase
      .from("journal_entries")
      .insert({ ...row, user_id: user.id });
    if (error) throw new Error(friendly(error));
  }
}

// Delete an entry
export async function removeEntry(id: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("You need to be signed in.");
  const { error } = await supabase.from("journal_entries").delete().eq("id", id).eq("user_id", user.id);
  if (error) throw new Error(error.message);
}

// 23505 = unique violation (one entry per day)
const friendly = (e: { code?: string; message: string }) =>
  e.code === "23505" ? "There's already an entry for that day." : e.message;
// Most recent entry (dashboard)
export async function getLatestEntry(): Promise<JournalEntry | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("journal_entries").select("*").order("date", { ascending: false }).limit(1);
  return data?.[0] ? toEntry(data[0] as Row) : null;
}
