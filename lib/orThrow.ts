/**
 * Server actions return `{ error }` instead of throwing (Next.js hides thrown messages in
 * production). Forms and dialogs show thrown errors, so this turns the returned one back into a throw.
 */
export async function orThrow<T extends { error?: string } | void>(result: Promise<T>): Promise<T> {
  const r = await result;
  if (r && typeof r === "object" && r.error) throw new Error(r.error);
  return r;
}
