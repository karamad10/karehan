import * as WebBrowser from "expo-web-browser";

// Single source of truth for app-owned external URLs (audit #8). The brand
// domain lives here once — changing it is a one-line edit, not a hunt across
// screens, and it never needs a code release beyond this constant.
export const WEB_ORIGIN = "https://talentsouq.it.com";

export const LINKS = {
  privacy: `${WEB_ORIGIN}/privacy`,
  terms: `${WEB_ORIGIN}/terms`,
} as const;

// Public, tappable HTTPS link for sharing a job (audit #17). Universal/App Links
// open it directly in the app when installed (see app.json associatedDomains /
// intentFilters and app/+native-intent.ts), and the web fallback page otherwise.
export function jobShareUrl(id: string): string {
  return `${WEB_ORIGIN}/jobs/${id}`;
}

// Open a URL in an in-app browser (SFSafariViewController / Chrome Custom Tabs)
// instead of kicking the user out to the system browser.
export async function openInApp(url: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    /* dismissed / unavailable — nothing actionable */
  }
}
