// Maps incoming universal / App Links to in-app routes (audit #17). Only job
// links are rewritten; everything else (auth deep links handled in
// AuthProvider, etc.) passes through unchanged. Runs for cold start,
// background, and foreground opens.
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const match = path.match(/\/jobs\/([^/?#]+)/);
    if (match) return `/(seeker)/job-detail?id=${match[1]}`;
  } catch {
    // Never let a parse error break linking — fall back to the original path.
  }
  return path;
}
