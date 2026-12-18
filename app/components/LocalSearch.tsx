/** Case-insensitive "does any of these fields contain every word of the search?" (lists filtered in the browser) */
export function matchesSearch(q: string, ...fields: (string | null | undefined)[]) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = fields.join(" \n ").toLowerCase();
  return words.every((w) => text.includes(w));
}
