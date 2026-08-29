// Maps incoming universal / App Links to in-app routes (audit #17). Only job
// links are rewritten; everything else (auth deep links handled in
// AuthProvider, etc.) passes through unchanged. Runs for cold start,
// background, and foreground opens.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const match = path.match(/\/jobs\/([^/?#]+)/);
    if (match) return `/(seeker)/job-detail?id=${match[1]}`;
    // Invitation links are redeemed by usePendingInvite() off the opening URL,
    // not by a route — pass them through so the root guard still lands the user
    // on the screen their role dictates.
    if (/(^|\/)invite(\?|$)/.test(path)) return path;
  } catch {
    // Never let a parse error break linking — fall back to the original path.
  }
  return path;
}
