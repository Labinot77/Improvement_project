/**
 * Mirror a list's filters in the address bar without a server round trip, so refresh, Back
 * and shared links keep your place. Default values are left out to keep URLs short.
 */
export function replaceQuery(params: Record<string, string | number | undefined | null>) {
  const next = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v != null && v !== "") next.set(k, String(v));
  const qs = next.toString();
  const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
}
