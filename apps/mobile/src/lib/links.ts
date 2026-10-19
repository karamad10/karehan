import { Linking } from "react-native";
import * as WebBrowser from "expo-web-browser";

// Single source of truth for app-owned external URLs (audit #8). The brand
// domain lives here once — changing it is a one-line edit, not a hunt across
// screens, and it never needs a code release beyond this constant.
export const WEB_ORIGIN = "https://talentsouq.it.com";

/**
 * Every published mailbox, on the domain the company controls (report
 * RPT-2026-014 §6: the `.com` brand domain belongs to someone else and never received
 * mail). If the brand domain changes, this is the one place to edit.
 */
export const CONTACT = {
  /** The address both stores and the website footer publish. */
  support: "support@talentsouq.it.com",
  privacy: "privacy@talentsouq.it.com",
  hello: "hello@talentsouq.it.com",
  accounts: "accounts@talentsouq.it.com",
} as const;

export const LINKS = {
  privacy: `${WEB_ORIGIN}/privacy`,
  terms: `${WEB_ORIGIN}/terms`,
  contact: `mailto:${CONTACT.support}`,
} as const;

/** Where a Premium account reaches its dedicated account manager. */
export const ACCOUNT_MANAGER_EMAIL = CONTACT.accounts;

/**
 * A pre-addressed mail to the account manager.
 *
 * The organization id goes in the body because the first thing support asks for
 * is which company is writing, and the person writing has no way to know it.
 */
export function accountManagerMailto(organizationId: string | null): string {
  const subject = encodeURIComponent("TalentSouq Premium — account manager");
  const body = encodeURIComponent(
    `\n\n---\nAccount reference: ${organizationId ?? "unknown"}`,
  );
  return `mailto:${ACCOUNT_MANAGER_EMAIL}?subject=${subject}&body=${body}`;
}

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

/**
 * Open a `mailto:` link.
 *
 * Not `openInApp`: an in-app browser cannot handle a non-http scheme, so
 * routing mail through it did nothing at all. Returns false when the device has
 * no mail client, which is the only case the caller can do anything about.
 */
export async function openMail(url: string): Promise<boolean> {
  try {
    await Linking.openURL(url);
    return true;
  } catch {
    return false;
  }
}
