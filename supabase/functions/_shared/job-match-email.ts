// Daily job-match email (docs/v3-daily-job-emails-spec.md): who gets one,
// which jobs qualify, and the email itself in English and Arabic.
//
// Pure TypeScript with no Deno or network calls, so node --test runs it
// (job-match-email.test.ts) and the edge function (job-match-email/index.ts)
// only does the I/O around it.
import { COUNTRY_NAMES } from "./country-names.ts";

export type Lang = "en" | "ar";
export type Frequency = "daily" | "weekly";

// ── Time (UAE) ──────────────────────────────────────────────────────────────
const UAE_OFFSET_MS = 4 * 3600_000; // Asia/Dubai has no daylight saving.
const DAY_MS = 86_400_000;

/** The UAE calendar date for an instant, as YYYY-MM-DD. */
export function uaeDate(now: number): string {
  return new Date(now + UAE_OFFSET_MS).toISOString().slice(0, 10);
}

/** 0 = Sunday … 1 = Monday, in UAE time. */
export function uaeWeekday(now: number): number {
  return new Date(now + UAE_OFFSET_MS).getUTCDay();
}

/** Daily users every day; weekly users on Monday (UAE). */
export function isDue(frequency: Frequency, now: number): boolean {
  return frequency === "daily" || uaeWeekday(now) === 1;
}

// ── Places ──────────────────────────────────────────────────────────────────
/** Every way a country is written, lower-cased, mapped to its ISO code. */
const COUNTRY_ALIASES: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const [code, [en, ar]] of Object.entries(COUNTRY_NAMES)) {
    map[en.toLowerCase()] = code;
    map[ar] = code;
    map[code.toLowerCase()] = code;
  }
  Object.assign(map, {
    uae: "AE", "u.a.e": "AE", "u.a.e.": "AE", emirates: "AE",
    ksa: "SA", "k.s.a": "SA", "kingdom of saudi arabia": "SA", saudi: "SA",
    "syrian arab republic": "SY",
    usa: "US", "united states of america": "US", uk: "GB", "united kingdom": "GB",
  });
  // City names people type instead of a country, for the places we serve.
  Object.assign(map, {
    dubai: "AE", "abu dhabi": "AE", abudhabi: "AE", sharjah: "AE", ajman: "AE", "ras al khaimah": "AE",
    fujairah: "AE", "al ain": "AE",
    riyadh: "SA", jeddah: "SA", dammam: "SA", khobar: "SA", "al khobar": "SA", mecca: "SA", makkah: "SA", medina: "SA",
    doha: "QA", "kuwait city": "KW", manama: "BH", muscat: "OM",
    damascus: "SY", aleppo: "SY", homs: "SY", lattakia: "SY", latakia: "SY", hama: "SY", tartus: "SY",
  });
  return map;
})();

function aliasOf(part: string): string | null {
  const key = part.trim().replace(/\s+/g, " ").toLowerCase();
  return key ? COUNTRY_ALIASES[key] ?? null : null;
}

/**
 * The country a free-text place names: "Dubai, UAE" → AE, "Jeddah, Saudi
 * Arabia" → SA, "Syria" → SY, "AbuDhabi,UAE" → AE. The last comma part wins
 * (it is where the country goes), then any part, then the whole text with its
 * spaces taken out ("UAEDubai" is too far gone and stays unknown).
 */
export function countryOf(text: string | null | undefined): string | null {
  const raw = (text ?? "").trim();
  if (!raw) return null;
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) {
    const hit = aliasOf(parts[i]);
    if (hit) return hit;
  }
  return aliasOf(raw.replace(/,/g, " "));
}

export const ANYWHERE = "*";

export type LocationPrefs = {
  preferredCountries: string[];
  preferredCities: string[];
  /** ISO code from the profile, or parsed from its location text. */
  homeCountry: string | null;
  /** With no countries chosen, "willing to relocate" opens up the whole Gulf. */
  willingToRelocate?: boolean;
};

/** The six GCC countries "willing to relocate" adds (team answer, v3 Q8). */
export const GCC = ["AE", "SA", "QA", "KW", "BH", "OM"] as const;

export type JobPlace = { locationText: string | null; locationMode: "on_site" | "remote" | "hybrid" | null };

/**
 * Whether a job is somewhere the candidate wants to work. Remote jobs always
 * are; "Anywhere" takes everything; otherwise the job's country must be one
 * they chose, or their home country when they chose none (plus every GCC
 * country when they're willing to relocate).
 */
export function locationAllowed(prefs: LocationPrefs, job: JobPlace): boolean {
  if (job.locationMode === "remote") return true;
  const chosen = prefs.preferredCountries.map((c) => c.toUpperCase());
  if (chosen.includes(ANYWHERE)) return true;
  const jobCountry = countryOf(job.locationText);
  if (!jobCountry) return false;
  if (chosen.length) return chosen.includes(jobCountry);
  if (prefs.willingToRelocate && (GCC as readonly string[]).includes(jobCountry)) return true;
  return prefs.homeCountry ? prefs.homeCountry.toUpperCase() === jobCountry : false;
}

/** Jobs in a city the candidate named rank above the rest of the country. */
export function cityBonus(prefs: LocationPrefs, job: JobPlace): number {
  if (!prefs.preferredCities.length || !job.locationText) return 0;
  const text = job.locationText.toLowerCase();
  return prefs.preferredCities.some((c) => c.trim() && text.includes(c.trim().toLowerCase())) ? 5 : 0;
}

// ── Who gets one ────────────────────────────────────────────────────────────
export type Recipient = {
  headline: string | null;
  skillCount: number;
  emailOn: boolean;
  frequency: Frequency;
};

/** A job title or at least three skills: enough to match on. */
export function hasEnoughToMatch(r: Pick<Recipient, "headline" | "skillCount">): boolean {
  return !!r.headline?.trim() || r.skillCount >= 3;
}

export function shouldEmail(r: Recipient, now: number): boolean {
  return r.emailOn && hasEnoughToMatch(r) && isDue(r.frequency, now);
}

// ── Picking the jobs ────────────────────────────────────────────────────────
export type Scored<T> = { job: T; score: number; relevance: number | null; createdAt: string };

/**
 * Keep jobs that score at least `minScore` and are known to be in the
 * candidate's line of work, best first (newest breaks ties), at most `max`.
 * Returns the picks and whether more qualified than fit.
 */
export function pickJobs<T>(scored: Scored<T>[], opts: { minScore: number; relevantMin: number; max: number }) {
  const qualified = scored
    .filter((s) => s.score >= opts.minScore && s.relevance !== null && s.relevance >= opts.relevantMin)
    .sort((a, b) => b.score - a.score || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  return { picks: qualified.slice(0, opts.max), more: qualified.length > opts.max };
}

// ── Labels ──────────────────────────────────────────────────────────────────
const arabicPlural = new Intl.PluralRules("ar");
type ArabicForms = { one: string; two: string; few: string; many: string; other: string };
function arabicCount(n: number, forms: ArabicForms): string {
  const cat = arabicPlural.select(n) as keyof ArabicForms;
  return (forms[cat] ?? forms.other).replace("{n}", String(n));
}
const AR_DAYS: ArabicForms = { one: "أمس", two: "منذ يومين", few: "منذ {n} أيام", many: "منذ {n} يوماً", other: "منذ {n} يوم" };
const AR_YEARS: ArabicForms = { one: "سنة", two: "سنتان", few: "{n} سنوات", many: "{n} سنة", other: "{n} سنة" };

/** "Today", "1d" … "6d", then "15 Nov" (UAE dates). */
export function ageLabel(createdAt: string, now: number, lang: Lang): string {
  const days = Math.round((Date.parse(uaeDate(now)) - Date.parse(uaeDate(Date.parse(createdAt)))) / DAY_MS);
  if (days <= 0) return lang === "ar" ? "اليوم" : "Today";
  if (days < 7) return lang === "ar" ? arabicCount(days, AR_DAYS) : `${days}d`;
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(createdAt));
}

/** "3–6 years", "5+ years", "Up to 2 years", or null when the job gives none. */
export function experienceLabel(min: number | null | undefined, max: number | null | undefined, lang: Lang): string | null {
  const lo = typeof min === "number" && min >= 0 ? min : null;
  const hi = typeof max === "number" && max > 0 ? max : null;
  if (lo === null && hi === null) return null;
  if (lang === "ar") {
    if (lo !== null && hi !== null && lo !== hi) return `${lo}–${hi} سنوات خبرة`;
    if (lo !== null && hi === null) return `${lo}+ سنوات خبرة`;
    const n = (hi ?? lo)!;
    return lo === null ? `حتى ${arabicCount(n, AR_YEARS)} خبرة` : `${arabicCount(n, AR_YEARS)} خبرة`;
  }
  if (lo !== null && hi !== null && lo !== hi) return `${lo}–${hi} years`;
  if (lo !== null && hi === null) return `${lo}+ years`;
  const n = (hi ?? lo)!;
  const unit = n === 1 ? "year" : "years";
  return lo === null ? `Up to ${n} ${unit}` : `${n} ${unit}`;
}

function compact(v: number): string {
  return v >= 1000 ? `${Math.round(v / 100) / 10}k`.replace(".0k", "k") : String(v);
}

/** Same wording as the website (labels.ts salaryLabel); null when not published. */
export function salaryLabel(min: number | null, max: number | null, currency: string | null, period: string | null, lang: Lang): string | null {
  const cur = currency || "AED";
  const lo = min && min > 0 ? min : null;
  const hi = max && max > 0 ? max : null;
  if (!lo && !hi) return null;
  const per = period === "year" ? (lang === "ar" ? " سنوياً" : " / year") : "";
  if (lo && hi) return (lo === hi ? `${cur} ${compact(lo)}` : `${cur} ${compact(lo)}–${compact(hi)}`) + per;
  if (lo) return (lang === "ar" ? `من ${cur} ${compact(lo)}` : `From ${cur} ${compact(lo)}`) + per;
  return (lang === "ar" ? `حتى ${cur} ${compact(hi!)}` : `Up to ${cur} ${compact(hi!)}`) + per;
}

/** "Dubai, UAE" style, with the country's short form. */
export function placeLabel(locationText: string | null, mode: JobPlace["locationMode"], lang: Lang): string | null {
  const text = (locationText ?? "")
    .replace(/\bUnited Arab Emirates\b/gi, "UAE")
    .replace(/\bKingdom of Saudi Arabia\b/gi, "Saudi Arabia")
    .replace(/\bKSA\b/g, "Saudi Arabia")
    .replace(/\bSyrian Arab Republic\b/gi, "Syria")
    .replace(/\s+,/g, ",")
    .replace(/\s+/g, " ")
    .trim();
  const remote = mode === "remote" ? (lang === "ar" ? "عن بُعد" : "Remote") : mode === "hybrid" ? (lang === "ar" ? "هجين" : "Hybrid") : null;
  if (!text) return remote;
  return remote ? `${text} · ${remote}` : text;
}

/** The company line: the employer, or "Client of {agency}" for a confidential posting. */
export function companyLabel(job: { companyName: string | null; isConfidential: boolean }, lang: Lang): string {
  const name = job.companyName?.trim() || null;
  if (job.isConfidential) {
    if (!name) return lang === "ar" ? "عميل سرّي" : "Confidential client";
    return lang === "ar" ? `عميل لدى ${name}` : `Client of ${name}`;
  }
  return name ?? (lang === "ar" ? "شركة" : "A company");
}

// ── Subject ─────────────────────────────────────────────────────────────────
function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

const SUBJECT_MAX = 110;

/** Titles are clipped at 40 characters, tighter when needed so the whole subject stays under 110. */
export function subjectFor(titles: string[], frequency: Frequency, lang: Lang): string {
  // Two jobs with the same title are named once ("Accountant, Accountant" reads as a bug).
  const seen = new Set<string>();
  const distinct = titles.filter((x) => {
    const k = x.trim().toLowerCase();
    return seen.has(k) ? false : (seen.add(k), true);
  });
  const build = (n: number): string => {
    const t = distinct.map((x) => clip(x, n));
    const one = titles.length === 1;
    const onlyOneName = !one && t.length === 1;
    if (lang === "ar") {
      const when = frequency === "weekly" ? "هذا الأسبوع" : "اليوم";
      if (one) return `وظيفة جديدة تناسبك: ${t[0]}`;
      if (onlyOneName) return `وظائف تناسبك ${when}: ${t[0]} والمزيد`;
      if (titles.length === 2) return `وظائف تناسبك ${when}: ${t[0]} و${t[1]}`;
      return `وظائف تناسبك ${when}: ${t[0]}، ${t[1]} والمزيد`;
    }
    const when = frequency === "weekly" ? "weekly" : "daily";
    if (one) return `New job match: ${t[0]}`;
    if (onlyOneName) return `Your ${when} job matches: ${t[0]} & more jobs`;
    if (titles.length === 2) return `Your ${when} job matches: ${t[0]} & ${t[1]}`;
    return `Your ${when} job matches: ${t[0]}, ${t[1]} & more jobs`;
  };
  let n = 40;
  let out = build(n);
  while (out.length >= SUBJECT_MAX && n > 12) out = build(--n);
  return out;
}

// ── The email ───────────────────────────────────────────────────────────────
export type EmailJob = {
  id: string;
  title: string;
  companyName: string | null;
  isConfidential: boolean;
  logoUrl: string | null;
  experienceMin: number | null;
  experienceMax: number | null;
  locationText: string | null;
  locationMode: JobPlace["locationMode"];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  createdAt: string;
  easyApply: boolean;
};

export type EmailInput = {
  lang: Lang;
  frequency: Frequency;
  firstName: string | null;
  jobs: EmailJob[];
  more: boolean;
  sendId: string;
  unsubscribeUrl: string;
  preferencesUrl: string;
  siteUrl: string;
  iosUrl: string;
  androidUrl: string;
  logoUrl: string;
  nudge: boolean;
  /** The candidate's first job match email: it opens by saying why it came and how to stop it. */
  first?: boolean;
  now: number;
};

const C = { paper: "#F3F3F1", card: "#FFFFFF", ink: "#0F3D35", muted: "#46605A", line: "#E2E6E4", orange: "#EA7C20", tint: "#FCE8D6", onTint: "#8A4508" };

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

export function jobUrl(siteUrl: string, jobId: string, sendId: string): string {
  return `${siteUrl}/jobs/${encodeURIComponent(jobId)}?src=email&s=${encodeURIComponent(sendId)}`;
}

const T = {
  en: {
    greeting: (n: string | null) => (n ? `Hi ${n}, here are job opportunities for you` : "Hi there, here are job opportunities for you"),
    preheader: (n: number) => (n === 1 ? "1 new job picked for your profile" : `${n} new jobs picked for your profile`),
    easy: "Easy Apply",
    view: "View job",
    seeAll: "See all your matches",
    nudge: "Add your skills and experience to get better matches.",
    nudgeLink: "Complete your profile",
    why: "You're getting this because job match emails are on for your TalentSouq account.",
    intro: "You're receiving job matches based on your TalentSouq profile.",
    introOff: "Turn them off",
    manage: "Manage email settings",
    unsub: "Unsubscribe",
    apps: "Get the app",
  },
  ar: {
    greeting: (n: string | null) => (n ? `مرحباً ${n}، إليك فرص عمل تناسبك` : "مرحباً، إليك فرص عمل تناسبك"),
    preheader: (n: number) => (n === 1 ? "وظيفة جديدة مختارة لملفك" : `${n} وظائف جديدة مختارة لملفك`),
    easy: "تقديم سريع",
    view: "عرض الوظيفة",
    seeAll: "عرض كل الوظائف المناسبة",
    nudge: "أضف مهاراتك وخبراتك لتحصل على وظائف أنسب.",
    nudgeLink: "أكمل ملفك",
    why: "تصلك هذه الرسالة لأن رسائل الوظائف المناسبة مفعّلة في حسابك على TalentSouq.",
    intro: "تصلك هذه الوظائف بناءً على ملفك في TalentSouq.",
    introOff: "إيقافها",
    manage: "إدارة إعدادات البريد",
    unsub: "إلغاء الاشتراك",
    apps: "حمّل التطبيق",
  },
} as const;

const ADDRESS = "Triovate Management Consultancies L.L.C · Office 08, Sheikh Shuaib R-190SH, Bur Dubai, Dubai, UAE";

function initialTile(name: string): string {
  const letter = esc((name.trim()[0] ?? "•").toUpperCase());
  return `<td width="44" valign="top" style="width:44px;padding:0"><div style="width:44px;height:44px;border-radius:6px;background:${C.line};color:${C.ink};font:600 18px/44px Arial,Helvetica,sans-serif;text-align:center">${letter}</div></td>`;
}

function jobCard(j: EmailJob, input: EmailInput): string {
  const { lang } = input;
  const t = T[lang];
  const align = lang === "ar" ? "right" : "left";
  const gap = lang === "ar" ? "padding-right:14px" : "padding-left:14px";
  const company = companyLabel(j, lang);
  const logo = j.logoUrl
    ? `<td width="44" valign="top" style="width:44px;padding:0"><img src="${esc(j.logoUrl)}" width="44" height="44" alt="" style="display:block;width:44px;height:44px;border-radius:6px;object-fit:cover;border:0"></td>`
    : initialTile(j.companyName?.trim() || company); // the agency's initial, never "C" for "Client of"
  const facts = [
    experienceLabel(j.experienceMin, j.experienceMax, lang),
    placeLabel(j.locationText, j.locationMode, lang),
    salaryLabel(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, lang),
  ].filter(Boolean) as string[];
  const badge = j.easyApply
    ? `<span style="display:inline-block;padding:3px 8px;border-radius:4px;background:${C.tint};color:${C.onTint};font:500 12px/16px Arial,Helvetica,sans-serif">${t.easy}</span>&nbsp;&nbsp;`
    : "";
  const href = esc(jobUrl(input.siteUrl, j.id, input.sendId));
  return `
<tr><td style="padding:0 0 12px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border-radius:6px">
    <tr><td style="padding:18px 20px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        ${logo}
        <td valign="top" style="${gap};text-align:${align}">
          <a href="${href}" style="color:${C.ink};text-decoration:none;font:600 17px/23px Arial,Helvetica,sans-serif">${esc(j.title)}</a>
          <div style="color:${C.muted};font:400 14px/20px Arial,Helvetica,sans-serif;padding-top:2px">${esc(company)}</div>
          ${facts.length ? `<div style="color:${C.muted};font:400 13px/19px Arial,Helvetica,sans-serif;padding-top:6px">${facts.map(esc).join(" &nbsp;·&nbsp; ")}</div>` : ""}
          <div style="padding-top:10px;font:400 12px/16px Arial,Helvetica,sans-serif;color:${C.muted}">${badge}${esc(ageLabel(j.createdAt, input.now, lang))}</div>
        </td>
      </tr></table>
    </td></tr>
  </table>
</td></tr>`;
}

export function renderEmail(input: EmailInput): { subject: string; html: string; text: string } {
  const { lang } = input;
  const t = T[lang];
  const dir = lang === "ar" ? "rtl" : "ltr";
  const align = lang === "ar" ? "right" : "left";
  const subject = subjectFor(input.jobs.map((j) => j.title), input.frequency, lang);
  const name = input.firstName?.trim() || null;

  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.preheader(input.jobs.length))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" dir="${dir}" style="width:100%;max-width:600px">
  <tr><td style="padding:4px 4px 20px 4px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="text-align:${align}"><a href="${esc(input.siteUrl)}"><img src="${esc(input.logoUrl)}" width="160" alt="TalentSouq" style="display:block;width:160px;height:auto;border:0"></a></td>
      <td style="text-align:${lang === "ar" ? "left" : "right"};font:500 12px/18px Arial,Helvetica,sans-serif;color:${C.muted};white-space:nowrap">
        ${t.apps}: <a href="${esc(input.iosUrl)}" style="color:${C.ink}">App Store</a> · <a href="${esc(input.androidUrl)}" style="color:${C.ink}">Google Play</a>
      </td>
    </tr></table>
  </td></tr>
  ${input.first ? `<tr><td style="padding:0 4px 12px 4px;text-align:${align};color:${C.muted};font:400 14px/20px Arial,Helvetica,sans-serif">${t.intro} <a href="${esc(input.unsubscribeUrl)}" style="color:${C.ink}">${t.introOff}</a></td></tr>` : ""}
  <tr><td style="padding:0 4px 16px 4px;text-align:${align};color:${C.ink};font:600 20px/28px Arial,Helvetica,sans-serif">${esc(t.greeting(name))}</td></tr>
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${input.jobs.map((j) => jobCard(j, input)).join("")}</table></td></tr>
  ${input.more ? `<tr><td align="center" style="padding:8px 0 4px 0"><a href="${esc(`${input.siteUrl}/jobs?src=email&s=${encodeURIComponent(input.sendId)}`)}" style="display:inline-block;padding:12px 22px;border-radius:6px;background:${C.ink};color:#FFFFFF;text-decoration:none;font:600 15px/20px Arial,Helvetica,sans-serif">${t.seeAll}</a></td></tr>` : ""}
  ${input.nudge ? `<tr><td style="padding:16px 4px 0 4px;text-align:${align};color:${C.muted};font:400 14px/20px Arial,Helvetica,sans-serif">${t.nudge} <a href="${esc(input.siteUrl)}/download" style="color:${C.ink}">${t.nudgeLink}</a></td></tr>` : ""}
  <tr><td style="padding:28px 4px 8px 4px;border-top:1px solid ${C.line};text-align:${align};color:${C.muted};font:400 12px/18px Arial,Helvetica,sans-serif">
    ${t.why}<br>
    <a href="${esc(input.preferencesUrl)}" style="color:${C.ink}">${t.manage}</a> · <a href="${esc(input.unsubscribeUrl)}" style="color:${C.ink}">${t.unsub}</a><br><br>
    <span dir="ltr">${esc(ADDRESS)}</span>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const lines = [
    ...(input.first ? [`${t.intro} ${t.introOff}: ${input.unsubscribeUrl}`, ""] : []),
    t.greeting(name),
    "",
    ...input.jobs.flatMap((j) => [
      j.title,
      companyLabel(j, lang),
      [experienceLabel(j.experienceMin, j.experienceMax, lang), placeLabel(j.locationText, j.locationMode, lang), salaryLabel(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, lang)].filter(Boolean).join(" · "),
      [j.easyApply ? t.easy : null, ageLabel(j.createdAt, input.now, lang)].filter(Boolean).join(" · "),
      jobUrl(input.siteUrl, j.id, input.sendId),
      "",
    ]),
    input.nudge ? `${t.nudge}\n` : "",
    t.why,
    `${t.manage}: ${input.preferencesUrl}`,
    `${t.unsub}: ${input.unsubscribeUrl}`,
    "",
    ADDRESS,
  ];
  return { subject, html, text: lines.join("\n") };
}
