import * as WebBrowser from "expo-web-browser";

// Single source of truth for app-owned external URLs (audit #8). The brand
// domain lives here once — changing it is a one-line edit, not a hunt across
// screens, and it never needs a code release beyond this constant.
export const WEB_ORIGIN = "https://talentsouq.com";

export const LINKS = {
  privacy: `${WEB_ORIGIN}/privacy`,
  terms: `${WEB_ORIGIN}/terms`,
} as const;

// Open a URL in an in-app browser (SFSafariViewController / Chrome Custom Tabs)
// instead of kicking the user out to the system browser.
export async function openInApp(url: string): Promise<void> {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    /* dismissed / unavailable — nothing actionable */
  }
}
