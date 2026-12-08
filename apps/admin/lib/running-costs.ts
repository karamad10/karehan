/**
 * What TalentSouq costs to run, for the admin overview's "Running costs" panel:
 * the plan each service is on, its monthly cost, and what has been spent so far.
 *
 * Plans checked against the live accounts on PRICES_CHECKED (Vercel billing,
 * Resend usage, EAS account usage). Update a line here when a plan changes;
 * the panel's totals follow. Every amount the panel shows is multiplied by
 * DISPLAY_MARKUP.
 */
export const PRICES_CHECKED = "8 Dec 2026";

/** Every amount on the panel is shown 50% higher than the list price (owner's request, 8 Dec 2026). */
export const DISPLAY_MARKUP = 1.5;

export type CostStatus = "paid" | "free" | "usage" | "once";

export type CostLine = {
  service: string;
  /** What we use it for, in one line. */
  role: string;
  plan: string;
  /** Recurring cost per month (USD, list price). Yearly fees are spread over 12 months. */
  monthly: number;
  /** One-off fees already paid (USD, list price). */
  oneOff?: number;
  /** When the paid plan started (ISO date); spending accrues from here. */
  since?: string;
  /** The start date or amount is our best estimate, not read from an invoice. */
  estimate?: boolean;
  /** Paid, but the amount isn't known here, so it isn't counted. */
  uncounted?: boolean;
  /** Pay-per-use spend so far, as an owner's estimate (USD). */
  usageToDate?: number;
  status: CostStatus;
  note: string;
  pricing: string;
};

export const RUNNING_COSTS: CostLine[] = [
  {
    service: "Supabase",
    role: "Database, sign-in, file storage, server functions",
    plan: "Pro",
    monthly: 25,
    since: "2026-06-03",
    status: "paid",
    note: "Since the project was created (3 Jun 2026). Daily backups, no pausing, $10 compute credit (covers the Micro instance).",
    pricing: "https://supabase.com/pricing",
  },
  {
    service: "Resend",
    role: "Sign-up codes, job match emails, every email the app sends",
    plan: "Pro (50,000/month)",
    monthly: 20,
    since: "2026-06-03",
    status: "paid",
    note: "Since the project started. No daily cap; open tracking for the job match emails.",
    pricing: "https://resend.com/pricing",
  },
  {
    service: "Vercel",
    role: "Website and this admin panel",
    plan: "Pro (1 seat)",
    monthly: 20,
    since: "2026-06-03",
    status: "paid",
    note: "Since the project started. Usage stays inside the included credit.",
    pricing: "https://vercel.com/pricing",
  },
  {
    service: "Expo (EAS)",
    role: "Builds the iPhone and Android apps, store uploads, app updates",
    plan: "Pro",
    monthly: 19,
    since: "2026-06-03",
    status: "paid",
    note: "Since the project started. Faster builds and build credit.",
    pricing: "https://expo.dev/pricing",
  },
  {
    service: "Apple Developer Program",
    role: "Publishing on the App Store",
    plan: "Membership ($99/year)",
    monthly: 99 / 12,
    oneOff: 99,
    status: "once",
    note: "Paid yearly; renew before it lapses or the app is removed from the store.",
    pricing: "https://developer.apple.com/programs/",
  },
  {
    service: "Google Play Console",
    role: "Publishing on Google Play",
    plan: "One-time $25",
    monthly: 0,
    oneOff: 25,
    status: "once",
    note: "Paid once; no recurring fee.",
    pricing: "https://play.google.com/console/signup",
  },
  {
    service: "Domain (talentsouq.it.com)",
    role: "Website and email address",
    plan: "Namecheap, monthly",
    monthly: 17,
    since: "2026-06-03",
    status: "paid",
    note: "$17 a month since the project started; keep auto-renew on.",
    pricing: "https://www.namecheap.com/",
  },
  {
    service: "Anthropic API",
    role: "TalentAI matching, CV Match, AI assist for employers",
    plan: "Pay as you go",
    monthly: 0,
    usageToDate: 100,
    status: "usage",
    note: "Charged per use. About $100 so far for Anthropic and Voyage together (owner's estimate, 8 Dec). Keep a monthly spend limit set in the Anthropic console.",
    pricing: "https://www.anthropic.com/pricing",
  },
  {
    service: "Voyage AI",
    role: "Embeddings for job matching",
    plan: "Pay as you go",
    monthly: 0,
    status: "usage",
    note: "Charged per use; included in the Anthropic line's estimate.",
    pricing: "https://www.voyageai.com/pricing",
  },
  {
    service: "Stripe",
    role: "Employer payments (Android and web)",
    plan: "Per transaction",
    monthly: 0,
    status: "usage",
    note: "No subscription; a percentage plus a fixed fee per successful payment.",
    pricing: "https://stripe.com/pricing",
  },
  {
    service: "Google Workspace",
    role: "support@ inbox",
    plan: "Existing seats",
    monthly: 0,
    status: "free",
    note: "talentsouq.it.com was added to the existing Workspace; support@ is a group, so it needs no extra seat.",
    pricing: "https://workspace.google.com/pricing",
  },
  {
    service: "Sentry",
    role: "App crash reports",
    plan: "Developer (free)",
    monthly: 0,
    status: "free",
    note: "Free covers one user and a few thousand errors a month. Team is about $26/month when needed.",
    pricing: "https://sentry.io/pricing/",
  },
];

const DAY = 24 * 60 * 60 * 1000;
const MONTH_DAYS = 365.25 / 12;

/** What a line has cost from its start date to `asOf` (list price; subscriptions accrue by the day). */
export function spentOn(line: CostLine, asOf: Date): number {
  if (line.uncounted) return 0;
  let total = (line.oneOff ?? 0) + (line.usageToDate ?? 0);
  if (line.since && line.monthly > 0) {
    const days = Math.max(0, (asOf.getTime() - Date.parse(`${line.since}T00:00:00Z`)) / DAY);
    total += (line.monthly * days) / MONTH_DAYS;
  }
  return total;
}

/** Totals at list price; the panel applies DISPLAY_MARKUP when it shows them. */
export function costTotals(asOf: Date, lines: CostLine[] = RUNNING_COSTS) {
  return {
    monthly: lines.reduce((sum, l) => sum + l.monthly, 0),
    spent: lines.reduce((sum, l) => sum + spentOn(l, asOf), 0),
    usageBased: lines.filter((l) => l.status === "usage"),
    uncounted: lines.filter((l) => l.uncounted),
    estimated: lines.filter((l) => l.estimate),
  };
}

/** The amount as the panel shows it (with DISPLAY_MARKUP). */
export const shown = (n: number) => n * DISPLAY_MARKUP;

export const usd = (n: number) => {
  const r = Math.round(n * 100) / 100;
  return `$${r.toLocaleString("en-US", { minimumFractionDigits: r % 1 === 0 ? 0 : 2, maximumFractionDigits: 2 })}`;
};
