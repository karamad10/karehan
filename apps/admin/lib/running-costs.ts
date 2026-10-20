/**
 * What TalentSouq costs to run, for the admin overview's "Running costs" panel.
 *
 * List prices in USD as of PRICES_CHECKED. Vendors change them: before paying,
 * open the pricing link. Update a line here when a plan changes; the panel's
 * totals follow.
 */
export const PRICES_CHECKED = "21 Oct 2026";

export type CostStatus = "upgrade" | "ok" | "paid" | "usage";

export type CostLine = {
  service: string;
  /** What we use it for, in one line. */
  role: string;
  /** Plan today and its monthly cost (USD). */
  now: { plan: string; monthly: number };
  /** Plan we need at launch and its monthly cost (USD). Yearly fees are spread over 12 months. */
  launch: { plan: string; monthly: number };
  status: CostStatus;
  /** Why the launch plan, or what to watch. */
  note: string;
  pricing: string;
};

export const RUNNING_COSTS: CostLine[] = [
  {
    service: "Supabase",
    role: "Database, sign-in, file storage, server functions",
    now: { plan: "Free", monthly: 0 },
    launch: { plan: "Pro", monthly: 25 },
    status: "upgrade",
    note: "Free projects pause after a week without traffic and have no daily backups. Pro includes backups and $10 of compute credit, which covers the Micro instance.",
    pricing: "https://supabase.com/pricing",
  },
  {
    service: "Resend",
    role: "Sign-up codes and every email the app sends",
    now: { plan: "Free (100/day)", monthly: 0 },
    launch: { plan: "Pro (50,000/month)", monthly: 20 },
    status: "upgrade",
    note: "Free stops at 100 emails a day: on a busy launch day later sign-ups would get no code. Pro removes the daily cap.",
    pricing: "https://resend.com/pricing",
  },
  {
    service: "Vercel",
    role: "Website and this admin panel",
    now: { plan: "Hobby", monthly: 0 },
    launch: { plan: "Pro (1 seat)", monthly: 20 },
    status: "upgrade",
    note: "Hobby is for non-commercial use only; a business site needs Pro. Priced per team member.",
    pricing: "https://vercel.com/pricing",
  },
  {
    service: "Expo (EAS)",
    role: "Builds the iPhone and Android apps, store uploads, app updates",
    now: { plan: "Free", monthly: 0 },
    launch: { plan: "Starter", monthly: 19 },
    status: "upgrade",
    note: "Free builds wait in a slow queue and are capped each month. Starter gives faster builds and build credit; Production is only needed at much larger scale.",
    pricing: "https://expo.dev/pricing",
  },
  {
    service: "Apple Developer Program",
    role: "Publishing on the App Store",
    now: { plan: "Membership", monthly: 99 / 12 },
    launch: { plan: "Membership ($99/year)", monthly: 99 / 12 },
    status: "paid",
    note: "Yearly; renew before it lapses or the app is removed from the store.",
    pricing: "https://developer.apple.com/programs/",
  },
  {
    service: "Google Play Console",
    role: "Publishing on Google Play",
    now: { plan: "One-time $25", monthly: 0 },
    launch: { plan: "One-time $25", monthly: 0 },
    status: "paid",
    note: "Already paid; no recurring fee.",
    pricing: "https://play.google.com/console/signup",
  },
  {
    service: "Google Workspace",
    role: "support@ inbox (karehanapp.com Workspace)",
    now: { plan: "Existing seats", monthly: 0 },
    launch: { plan: "Existing seats", monthly: 0 },
    status: "ok",
    note: "talentsouq.it.com was added to the existing Workspace; support@ is a group, so it needs no extra seat.",
    pricing: "https://workspace.google.com/pricing",
  },
  {
    service: "Sentry",
    role: "App crash reports",
    now: { plan: "Developer (free)", monthly: 0 },
    launch: { plan: "Developer (free)", monthly: 0 },
    status: "ok",
    note: "Free covers one user and a few thousand errors a month. Move to Team (about $26/month) when the team grows or the quota runs out.",
    pricing: "https://sentry.io/pricing/",
  },
  {
    service: "Anthropic API",
    role: "TalentAI matching, AI assist for employers",
    now: { plan: "Pay as you go", monthly: 0 },
    launch: { plan: "Pay as you go", monthly: 0 },
    status: "usage",
    note: "Charged per use (Claude Haiku for most calls, Opus for the heavier ones). Set a monthly spend limit in the Anthropic console.",
    pricing: "https://www.anthropic.com/pricing",
  },
  {
    service: "Stripe",
    role: "Employer payments (Android and web)",
    now: { plan: "No monthly fee", monthly: 0 },
    launch: { plan: "Per transaction", monthly: 0 },
    status: "usage",
    note: "No subscription; a percentage plus a fixed fee per successful payment.",
    pricing: "https://stripe.com/pricing",
  },
  {
    service: "Domain (talentsouq.it.com)",
    role: "Website and email address",
    now: { plan: "Namecheap, yearly", monthly: 0 },
    launch: { plan: "Namecheap, yearly", monthly: 0 },
    status: "paid",
    note: "Yearly renewal at Namecheap; keep auto-renew on. Check the renewal price there.",
    pricing: "https://www.namecheap.com/",
  },
];

export function costTotals(lines: CostLine[] = RUNNING_COSTS) {
  const now = lines.reduce((sum, l) => sum + l.now.monthly, 0);
  const launch = lines.reduce((sum, l) => sum + l.launch.monthly, 0);
  return {
    now,
    launch,
    increase: launch - now,
    toUpgrade: lines.filter((l) => l.status === "upgrade"),
    usageBased: lines.filter((l) => l.status === "usage"),
  };
}

export const usd = (n: number) => `$${n.toFixed(n % 1 === 0 ? 0 : 2)}`;
