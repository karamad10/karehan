// Maps incoming universal / App Links to in-app routes (audit #17). Only job
// links are rewritten; everything else (auth deep links handled in
// AuthProvider, etc.) passes through unchanged. Runs for cold start,
// background, and foreground opens.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const match = path.match(/\/jobs\/([^/?#]+)/);
    if (match) {
      // Keep the job-match email's tracking (?src=email&s={send id}) so the
      // click is counted and an application made from it is attributed.
      const query = path.includes("?") ? new URLSearchParams(path.slice(path.indexOf("?") + 1).split("#")[0]) : null;
      const src = query?.get("src");
      const sendId = query?.get("s");
      const tracking = src === "email" && sendId ? `&src=email&s=${encodeURIComponent(sendId)}` : "";
      return `/(seeker)/job-detail?id=${match[1]}${tracking}`;
    }
    // Invitation links are redeemed by usePendingInvite() off the opening URL,
    // not by a route — pass them through so the root guard still lands the user
    // on the screen their role dictates.
    if (/(^|\/)invite(\?|$)/.test(path)) return path;
  } catch {
    // Never let a parse error break linking — fall back to the original path.
  }
  return path;
}
