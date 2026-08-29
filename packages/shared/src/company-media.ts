/**
 * Employer Branding (docs/specs/employer-mobile-app.md, Section 7).
 *
 * Career Page lives on the web app (a candidate reading it is not logged in and
 * may not have the app); Employee Stories and Corporate Videos are content the
 * employer manages from the mobile app and the career page renders.
 */
export const MEDIA_KINDS = ["story", "video"] as const;
export type MediaKind = (typeof MEDIA_KINDS)[number];

/** Video hosts we accept. Anything else is rejected rather than embedded blind. */
const VIDEO_HOSTS = [
  "youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be",
  "vimeo.com", "www.vimeo.com", "player.vimeo.com",
];

export function isSupportedVideoUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return VIDEO_HOSTS.includes(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Normalize a YouTube/Vimeo watch URL to its embeddable form so the career page
 * can put it straight in an iframe. Returns null when the URL is not a
 * recognised video link.
 */
export function toEmbedUrl(url: string): string | null {
  if (!isSupportedVideoUrl(url)) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  const host = u.hostname.toLowerCase();

  if (host === "youtu.be") {
    const id = u.pathname.slice(1);
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
  }
  if (host.endsWith("youtube.com")) {
    if (u.pathname.startsWith("/embed/")) return u.toString();
    const id = u.searchParams.get("v");
    return id ? `https://www.youtube.com/embed/${encodeURIComponent(id)}` : null;
  }
  if (host.endsWith("vimeo.com")) {
    if (host === "player.vimeo.com") return u.toString();
    const id = u.pathname.split("/").filter(Boolean)[0];
    return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
  }
  return null;
}

/**
 * Career-page slugs appear in a public URL, so the shape is constrained here
 * and again by a CHECK constraint in the database.
 */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

const RESERVED_SLUGS = new Set([
  "admin", "api", "app", "auth", "careers", "jobs", "login", "privacy",
  "settings", "signup", "terms", "www",
]);

export function isValidSlug(slug: string): boolean {
  if (RESERVED_SLUGS.has(slug)) return false;
  return /^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/.test(slug);
}
