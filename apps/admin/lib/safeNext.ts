/**
 * Where to go after sign-in: only ever a page of this site. Parsing first and
 * comparing the origin catches what a check on the first characters misses
 * ("/\evil.com" is another site to a browser).
 */
export function safeNext(raw: string | null, requestUrl: string, fallback = "/set-password"): URL {
  const home = new URL(fallback, requestUrl);
  if (!raw?.startsWith("/")) return home;
  try {
    const target = new URL(raw, requestUrl);
    return target.origin === home.origin && !target.pathname.startsWith("//") ? target : home;
  } catch {
    return home;
  }
}
