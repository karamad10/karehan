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
const AR_JOBS: ArabicForms = { one: "وظيفة جديدة", two: "وظيفتان جديدتان", few: "{n} وظائف جديدة", many: "{n} وظيفة جديدة", other: "{n} وظيفة جديدة" };

/** "Posted today", "Posted yesterday", "Posted 3 days ago"; past four weeks, "Posted 15 Nov" (UAE dates). */
export function postedLabel(createdAt: string, now: number, lang: Lang): string {
  const days = Math.round((Date.parse(uaeDate(now)) - Date.parse(uaeDate(Date.parse(createdAt)))) / DAY_MS);
  if (lang === "ar") {
    if (days <= 0) return "نُشرت اليوم";
    if (days < 28) return `نُشرت ${arabicCount(days, AR_DAYS)}`;
  } else {
    if (days <= 0) return "Posted today";
    if (days === 1) return "Posted yesterday";
    if (days < 28) return `Posted ${days} days ago`;
  }
  const date = new Intl.DateTimeFormat(lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Asia/Dubai",
  }).format(new Date(createdAt));
  return lang === "ar" ? `نُشرت في ${date}` : `Posted ${date}`;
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

/** "AED 12k–15k / month"; null when the employer didn't publish a salary. */
export function salaryLabel(min: number | null, max: number | null, currency: string | null, period: string | null, lang: Lang): string | null {
  const cur = currency || "AED";
  const lo = min && min > 0 ? min : null;
  const hi = max && max > 0 ? max : null;
  if (!lo && !hi) return null;
  const per =
    period === "year" ? (lang === "ar" ? " سنوياً" : " / year")
    : period === "month" ? (lang === "ar" ? " شهرياً" : " / month")
    : "";
  if (lo && hi) return (lo === hi ? `${cur} ${compact(lo)}` : `${cur} ${compact(lo)}–${compact(hi)}`) + per;
  if (lo) return (lang === "ar" ? `من ${cur} ${compact(lo)}` : `From ${cur} ${compact(lo)}`) + per;
  return (lang === "ar" ? `حتى ${cur} ${compact(hi!)}` : `Up to ${cur} ${compact(hi!)}`) + per;
}

const EMPLOYMENT: Record<string, [string, string]> = {
  full_time: ["Full-time", "دوام كامل"],
  part_time: ["Part-time", "دوام جزئي"],
  contract: ["Contract", "عقد مؤقت"],
  freelance: ["Freelance", "عمل حر"],
};

export function employmentLabel(type: string | null | undefined, lang: Lang): string | null {
  const pair = type ? EMPLOYMENT[type] : undefined;
  return pair ? pair[lang === "ar" ? 1 : 0] : null;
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

const SMALL_WORDS = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with", "&"]);

/**
 * Job titles in one consistent style: "senior manager accountant" →
 * "Senior Manager Accountant", "SENIOR ACCOUNTANT" → "Senior Accountant".
 * Short words stay small ("Head of HR"), acronyms and brand spellings stay as
 * typed (HR, IFRS, iOS). Arabic titles are left alone.
 */
export function tidyTitle(title: string): string {
  const t = title.replace(/\s+/g, " ").trim();
  if (!/[a-z]/i.test(t)) return t;
  const allCaps = t === t.toUpperCase();
  return t
    .split(" ")
    .map((w, i) => {
      const lower = w.toLowerCase();
      if (i > 0 && SMALL_WORDS.has(lower)) return lower;
      if (allCaps) {
        // In a title typed all in capitals, short words are most likely acronyms (HR, IT, CFO).
        if (w.replace(/[^A-Z]/g, "").length <= 3) return w;
        w = lower;
      } else if (/[A-Z]/.test(w.slice(1))) {
        return w;
      }
      return w.replace(/(^|[-/(])([a-z])/g, (_m, p: string, c: string) => p + c.toUpperCase());
    })
    .join(" ");
}

// ── Company logos ───────────────────────────────────────────────────────────
/** Width and height from the first bytes of a PNG, JPEG, GIF or WebP; null for anything else. */
export function imageSize(b: Uint8Array): { width: number; height: number } | null {
  const u16be = (i: number) => (b[i] << 8) | b[i + 1];
  const u16le = (i: number) => b[i] | (b[i + 1] << 8);
  const u24le = (i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  const u32be = (i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
  const ok = (w: number, h: number) => (w > 0 && h > 0 ? { width: w, height: h } : null);
  if (b.length >= 24 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return ok(u32be(16), u32be(20));
  if (b.length >= 10 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return ok(u16le(6), u16le(8));
  if (b.length >= 30 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
    const kind = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (kind === "VP8 ") return ok(u16le(26) & 0x3fff, u16le(28) & 0x3fff);
    if (kind === "VP8L") {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return ok((bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1);
    }
    if (kind === "VP8X") return ok(u24le(24) + 1, u24le(27) + 1);
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) { i++; continue; }
      // Start-of-frame markers carry the size; C4, C8 and CC are other tables.
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return ok(u16be(i + 7), u16be(i + 5));
      i += 2 + u16be(i + 2);
    }
  }
  return null;
}

/** The size to show a logo at so all of it fits in a `box`-pixel square, never cropped or stretched. */
export function fitLogo(width: number, height: number, box: number): { width: number; height: number } {
  const scale = box / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

// ── Subject ─────────────────────────────────────────────────────────────────
function clip(s: string, n: number): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
}

/** "Sherihan, 2 new jobs match your profile" (team review, 17 Dec 2026). */
export function subjectFor(count: number, firstName: string | null, frequency: Frequency, lang: Lang): string {
  const name = firstName?.trim() ? clip(firstName, 30) : null;
  if (lang === "ar") {
    const jobs = arabicCount(count, AR_JOBS);
    const when = frequency === "weekly" ? " هذا الأسبوع" : "";
    return name ? `${name}، ${jobs} تناسب ملفك${when}` : `${jobs} تناسب ملفك${when}`;
  }
  const jobs = count === 1 ? "1 new job matches" : `${count} new jobs match`;
  const when = frequency === "weekly" ? " this week" : "";
  return name ? `${name}, ${jobs} your profile${when}` : `${jobs[0].toUpperCase()}${jobs.slice(1)} your profile${when}`;
}

// ── The email ───────────────────────────────────────────────────────────────
export type EmailJob = {
  id: string;
  title: string;
  companyName: string | null;
  isConfidential: boolean;
  logoUrl: string | null;
  /** The logo's own size; without it the card shows the company's initial instead (no way to fit it safely). */
  logoWidth?: number | null;
  logoHeight?: number | null;
  experienceMin: number | null;
  experienceMax: number | null;
  locationText: string | null;
  locationMode: JobPlace["locationMode"];
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
  salaryPeriod: string | null;
  employmentType?: string | null;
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
  /** Profile completeness, 0–100; under 70 the profile box says how complete it is. */
  completeness?: number | null;
  /** The candidate's first job match email: it opens by saying why it came. */
  first?: boolean;
  now: number;
};

// TalentSouq brand: forest green ink, warm paper, orange accent.
const C = {
  paper: "#F3F3F1",
  card: "#FFFFFF",
  ink: "#0F3D35",
  body: "#1F2D2A",
  muted: "#5A6B67",
  line: "#E2E6E4",
  orange: "#EA7C20",
  tint: "#E8F0ED",
  chip: "#F1F4F3",
};
const FONT = "Inter,'Helvetica Neue',Helvetica,Arial,sans-serif";
const font = (weight: number, size: number, line: number) => `font-family:${FONT};font-weight:${weight};font-size:${size}px;line-height:${line}px`;

const SUPPORT_EMAIL = "support@talentsouq.it.com";
const ADDRESS = "Triovate Management Consultancies L.L.C · Office 08, Sheikh Shuaib R-190SH, Bur Dubai, Dubai, UAE";
const LOGO_BOX = 46;

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function track(url: string, sendId: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}src=email&s=${encodeURIComponent(sendId)}`;
}

export function jobUrl(siteUrl: string, jobId: string, sendId: string): string {
  return track(`${siteUrl}/jobs/${encodeURIComponent(jobId)}`, sendId);
}

const T = {
  en: {
    hello: (n: string | null) => (n ? `Hi ${n},` : "Hi there,"),
    lead: (count: number, weekly: boolean) =>
      `${count === 1 ? "We found a new job that matches" : `We found ${count} new jobs that match`} your profile${weekly ? " this week" : ""}.`,
    preheader: (count: number) => (count === 1 ? "A new job picked for your profile, with salary and location." : `${count} new jobs picked for your profile, with salary and location.`),
    easy: "Easy Apply",
    view: "View job",
    explore: "Explore more jobs",
    profileTitle: "Better profile. Better matches.",
    profileBody: "Keep your profile updated to receive more relevant opportunities.",
    profilePct: (p: number) => `Your profile is ${p}% complete.`,
    profileCta: "Update my profile",
    intro: "You're receiving job matches based on your TalentSouq profile. You can change or stop them at the bottom of this email.",
    apps: "Get the TalentSouq app",
    why: "You're getting this email because job match emails are on for your TalentSouq account.",
    manage: "Manage notification preferences",
    unsub: "Unsubscribe",
    privacy: "Privacy policy",
    contact: "Questions? Email us at",
    rights: (y: number) => `© ${y} TalentSouq. All rights reserved.`,
    iosAlt: "Download on the App Store",
    androidAlt: "Get it on Google Play",
  },
  ar: {
    hello: (n: string | null) => (n ? `مرحباً ${n}،` : "مرحباً،"),
    lead: (count: number, weekly: boolean) => `وجدنا ${arabicCount(count, AR_JOBS)} تناسب ملفك${weekly ? " هذا الأسبوع" : ""}.`,
    preheader: (count: number) => `${arabicCount(count, AR_JOBS)} مختارة لملفك، مع الراتب والموقع.`,
    easy: "تقديم سريع",
    view: "عرض الوظيفة",
    explore: "استكشف المزيد من الوظائف",
    profileTitle: "ملف أفضل. وظائف أنسب.",
    profileBody: "حدّث ملفك باستمرار لتصلك فرص أكثر ملاءمة.",
    profilePct: (p: number) => `اكتمل ملفك بنسبة ${p}%.`,
    profileCta: "تحديث ملفي",
    intro: "تصلك هذه الوظائف بناءً على ملفك في TalentSouq. يمكنك تغييرها أو إيقافها من أسفل هذه الرسالة.",
    apps: "حمّل تطبيق TalentSouq",
    why: "تصلك هذه الرسالة لأن رسائل الوظائف المناسبة مفعّلة في حسابك على TalentSouq.",
    manage: "إدارة إعدادات الإشعارات",
    unsub: "إلغاء الاشتراك",
    privacy: "سياسة الخصوصية",
    contact: "لديك سؤال؟ راسلنا على",
    rights: (y: number) => `© ${y} TalentSouq. جميع الحقوق محفوظة.`,
    iosAlt: "حمّل من App Store",
    androidAlt: "احصل عليه من Google Play",
  },
} as const;

/** A button that renders as a button in Outlook too (the colour sits on the cell, not only the link). */
function button(href: string, label: string, kind: "solid" | "outline", cls = "", side?: "left" | "right"): string {
  const solid = kind === "solid";
  return `<table role="presentation" cellpadding="0" cellspacing="0"${side ? ` align="${side}"` : ""} class="${cls}" style="border-collapse:separate"><tr><td align="center" style="border-radius:8px;background:${solid ? C.ink : C.card};border:1.5px solid ${C.ink}"><a href="${esc(href)}" style="display:block;padding:10px 20px;${font(600, 15, 20)};color:${solid ? "#FFFFFF" : C.ink};text-decoration:none;border-radius:8px;white-space:nowrap">${esc(label)}</a></td></tr></table>`;
}

function logoCell(j: EmailJob, company: string): string {
  const frame = (inner: string, bg: string) =>
    `<td width="${LOGO_BOX + 10}" valign="top" style="width:${LOGO_BOX + 10}px;padding:0"><table role="presentation" width="${LOGO_BOX + 10}" cellpadding="0" cellspacing="0" style="width:${LOGO_BOX + 10}px;border:1px solid ${C.line};border-radius:10px;background:${bg};border-collapse:separate"><tr><td align="center" valign="middle" height="${LOGO_BOX + 8}" style="height:${LOGO_BOX + 8}px;padding:0">${inner}</td></tr></table></td>`;
  if (j.logoUrl && j.logoWidth && j.logoHeight) {
    const fit = fitLogo(j.logoWidth, j.logoHeight, LOGO_BOX);
    return frame(`<img src="${esc(j.logoUrl)}" width="${fit.width}" height="${fit.height}" alt="" style="display:block;width:${fit.width}px;height:${fit.height}px;border:0;margin:0 auto">`, C.card);
  }
  // No logo (or one we couldn't measure): the company's initial, never "C" for "Client of".
  const letter = esc(((j.companyName?.trim() || company).trim()[0] ?? "•").toUpperCase());
  return frame(`<span style="${font(700, 20, 24)};color:${C.ink}">${letter}</span>`, C.tint);
}

function jobCard(j: EmailJob, input: EmailInput): string {
  const { lang } = input;
  const t = T[lang];
  const align = lang === "ar" ? "right" : "left";
  const far = lang === "ar" ? "left" : "right";
  const gap = lang === "ar" ? "padding-right:14px" : "padding-left:14px";
  const company = companyLabel(j, lang);
  const place = placeLabel(j.locationText, j.locationMode, lang);
  const salary = salaryLabel(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, lang);
  const chips = [employmentLabel(j.employmentType, lang), experienceLabel(j.experienceMin, j.experienceMax, lang)].filter(Boolean) as string[];
  const href = jobUrl(input.siteUrl, j.id, input.sendId);
  const chip = (s: string) =>
    `<span style="display:inline-block;margin:0 0 6px 0;padding:4px 10px;border-radius:999px;background:${C.chip};color:${C.body};${font(500, 13, 18)}">${esc(s)}</span>`;
  return `
<tr><td style="padding:0 0 14px 0">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.card};border:1px solid ${C.line};border-radius:12px;border-collapse:separate">
    <tr><td class="card-pad" style="padding:20px 22px 18px 22px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        ${logoCell(j, company)}
        <td valign="top" style="${gap};text-align:${align}">
          <a href="${esc(href)}" style="color:${C.ink};text-decoration:none;${font(700, 18, 24)}">${esc(tidyTitle(j.title))}</a>
          <div style="padding-top:3px;color:${C.body};${font(600, 14, 20)}">${esc(company)}</div>
          ${place ? `<div style="padding-top:2px;color:${C.muted};${font(400, 14, 20)}">${esc(place)}</div>` : ""}
        </td>
      </tr></table>
      ${salary ? `<div style="padding-top:14px;text-align:${align};color:${C.ink};${font(700, 16, 22)}">${esc(salary)}</div>` : ""}
      ${chips.length ? `<div style="padding-top:${salary ? 8 : 14}px;text-align:${align}">${chips.map(chip).join("&nbsp; ")}</div>` : ""}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:10px;border-top:1px solid ${C.line}"><tr>
        <td class="stack" valign="middle" style="padding-top:14px;text-align:${align};color:${C.muted};${font(400, 13, 18)}">${esc(postedLabel(j.createdAt, input.now, lang))}</td>
        <td class="stack stack-btn" valign="middle" align="${far}" style="padding-top:14px;text-align:${far}">${button(href, j.easyApply ? t.easy : t.view, j.easyApply ? "solid" : "outline", "btn", far)}</td>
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
  const name = input.firstName?.trim() || null;
  const weekly = input.frequency === "weekly";
  const subject = subjectFor(input.jobs.length, name, input.frequency, lang);
  const year = new Date(input.now).getUTCFullYear();
  const exploreUrl = track(`${input.siteUrl}/jobs`, input.sendId);
  const profileUrl = track(`${input.siteUrl}/seeker/profile`, input.sendId);
  const privacyUrl = `${input.siteUrl}/privacy`;
  const pct = typeof input.completeness === "number" && input.completeness < 70 ? Math.max(0, Math.round(input.completeness)) : null;
  // Apple publishes the Arabic badge only through its badge tool; the website uses the English one for both too.
  const iosBadge = `${input.siteUrl}/badges/app-store-en.png`;
  const androidBadge = `${input.siteUrl}/badges/google-play-${lang}.png`;
  const link = (href: string, label: string) => `<a href="${esc(href)}" style="color:${C.ink};text-decoration:underline">${esc(label)}</a>`;

  const html = `<!DOCTYPE html>
<html lang="${lang}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>${esc(subject)}</title>
<style>
  @media only screen and (max-width:480px) {
    .outer { padding:16px 8px !important; }
    .card-pad { padding:16px 16px 14px 16px !important; }
    .stack { display:block !important; width:100% !important; text-align:${align} !important; }
    .stack-btn { padding-top:12px !important; }
    .btn { width:100% !important; }
    .badge { margin-bottom:8px !important; }
  }
</style></head>
<body style="margin:0;padding:0;background:${C.paper};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(t.preheader(input.jobs.length))}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.paper}"><tr><td class="outer" align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" dir="${dir}" style="width:100%;max-width:600px">
  <tr><td style="padding:0 4px 22px 4px;text-align:${align}"><a href="${esc(input.siteUrl)}"><img src="${esc(input.logoUrl)}" width="168" alt="TalentSouq" style="display:inline-block;width:168px;height:auto;border:0"></a></td></tr>
  <tr><td style="padding:0 4px 4px 4px;text-align:${align};color:${C.ink};${font(700, 24, 32)}">${esc(t.hello(name))}</td></tr>
  <tr><td style="padding:0 4px 20px 4px;text-align:${align};color:${C.body};${font(400, 16, 24)}">${esc(t.lead(input.jobs.length, weekly))}</td></tr>
  ${input.first ? `<tr><td style="padding:0 4px 18px 4px;text-align:${align};color:${C.muted};${font(400, 13, 19)}">${esc(t.intro)}</td></tr>` : ""}
  <tr><td><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${input.jobs.map((j) => jobCard(j, input)).join("")}</table></td></tr>
  <tr><td align="center" style="padding:6px 0 26px 0">${button(exploreUrl, t.explore, "outline")}</td></tr>
  <tr><td style="padding:0 0 28px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.tint};border-radius:12px;border-collapse:separate"><tr><td style="padding:22px;text-align:${align}">
      <div style="color:${C.ink};${font(700, 17, 24)}">${esc(t.profileTitle)}</div>
      <div style="padding:6px 0 16px 0;color:${C.body};${font(400, 15, 22)}">${esc(t.profileBody)}${pct !== null ? ` <strong>${esc(t.profilePct(pct))}</strong>` : ""}</div>
      ${button(profileUrl, t.profileCta, "solid")}
    </td></tr></table>
  </td></tr>
  <tr><td style="padding:24px 4px 8px 4px;border-top:1px solid ${C.line};text-align:${align}">
    <div style="padding-bottom:10px;color:${C.ink};${font(600, 14, 20)}">${esc(t.apps)}</div>
    <a href="${esc(input.iosUrl)}" class="badge" style="display:inline-block;text-decoration:none"><img src="${esc(iosBadge)}" width="120" height="40" alt="${esc(t.iosAlt)}" style="display:inline-block;width:120px;height:40px;border:0"></a>&nbsp;&nbsp;<a href="${esc(input.androidUrl)}" class="badge" style="display:inline-block;text-decoration:none"><img src="${esc(androidBadge)}" width="134" height="40" alt="${esc(t.androidAlt)}" style="display:inline-block;width:134px;height:40px;border:0"></a>
  </td></tr>
  <tr><td style="padding:18px 4px 32px 4px;text-align:${align};color:${C.muted};${font(400, 12, 19)}">
    ${esc(t.why)}<br>
    ${link(input.preferencesUrl, t.manage)} &nbsp;·&nbsp; ${link(input.unsubscribeUrl, t.unsub)} &nbsp;·&nbsp; ${link(privacyUrl, t.privacy)}<br><br>
    ${esc(t.contact)} ${link(`mailto:${SUPPORT_EMAIL}`, SUPPORT_EMAIL)}<br>
    <span dir="ltr">${esc(ADDRESS)}</span><br>
    ${esc(t.rights(year))}
  </td></tr>
</table>
</td></tr></table>
</body></html>`;

  const lines = [
    t.hello(name),
    t.lead(input.jobs.length, weekly),
    "",
    ...(input.first ? [t.intro, ""] : []),
    ...input.jobs.flatMap((j) => [
      tidyTitle(j.title),
      [companyLabel(j, lang), placeLabel(j.locationText, j.locationMode, lang)].filter(Boolean).join(" · "),
      [
        salaryLabel(j.salaryMin, j.salaryMax, j.salaryCurrency, j.salaryPeriod, lang),
        employmentLabel(j.employmentType, lang),
        experienceLabel(j.experienceMin, j.experienceMax, lang),
      ].filter(Boolean).join(" · "),
      postedLabel(j.createdAt, input.now, lang),
      `${j.easyApply ? t.easy : t.view}: ${jobUrl(input.siteUrl, j.id, input.sendId)}`,
      "",
    ]),
    `${t.explore}: ${exploreUrl}`,
    "",
    t.profileTitle,
    pct !== null ? `${t.profileBody} ${t.profilePct(pct)}` : t.profileBody,
    `${t.profileCta}: ${profileUrl}`,
    "",
    `${t.apps}: App Store ${input.iosUrl} · Google Play ${input.androidUrl}`,
    "",
    t.why,
    `${t.manage}: ${input.preferencesUrl}`,
    `${t.unsub}: ${input.unsubscribeUrl}`,
    `${t.privacy}: ${privacyUrl}`,
    `${t.contact} ${SUPPORT_EMAIL}`,
    ADDRESS,
    t.rights(year),
  ];
  return { subject, html, text: lines.join("\n") };
}
