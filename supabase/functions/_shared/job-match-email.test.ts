// Run: node --test supabase/functions/_shared/job-match-email.test.ts (Node 22.6+ strips the types).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ageLabel,
  companyLabel,
  countryOf,
  experienceLabel,
  hasEnoughToMatch,
  isDue,
  locationAllowed,
  pickJobs,
  placeLabel,
  renderEmail,
  salaryLabel,
  shouldEmail,
  subjectFor,
  uaeDate,
  type EmailJob,
} from "./job-match-email.ts";

// Monday 8 Dec 2026, 03:00 UTC = 07:00 in Dubai.
const MON = Date.parse("2026-12-08T03:00:00Z") - 86_400_000; // Mon 7 Dec 2026 03:00Z
const TUE = MON + 86_400_000;

test("UAE date and weekly due day", () => {
  assert.equal(uaeDate(Date.parse("2026-12-07T21:00:00Z")), "2026-12-08"); // 01:00 in Dubai
  assert.equal(isDue("daily", TUE), true);
  assert.equal(isDue("weekly", MON), true);
  assert.equal(isDue("weekly", TUE), false);
});

test("countryOf reads the places people type", () => {
  assert.equal(countryOf("Dubai, United Arab Emirates"), "AE");
  assert.equal(countryOf("Dubai, UAE"), "AE");
  assert.equal(countryOf("AbuDhabi,UAE"), "AE");
  assert.equal(countryOf("Jeddah, Saudi Arabia"), "SA");
  assert.equal(countryOf("Riyadh, KSA"), "SA");
  assert.equal(countryOf("Syria"), "SY");
  assert.equal(countryOf("Lattakia"), "SY");
  assert.equal(countryOf("Equatorial Guinea"), "GQ");
  assert.equal(countryOf("Nairobi, Kenya"), "KE");
  assert.equal(countryOf("دبي، الإمارات"), null); // Arabic comma: not split, whole string unknown
  assert.equal(countryOf("الإمارات"), "AE");
  assert.equal(countryOf(""), null);
  assert.equal(countryOf("Somewhere"), null);
});

test("locationAllowed: remote, anywhere, chosen countries, home country", () => {
  const onsite = (t: string) => ({ locationText: t, locationMode: "on_site" as const });
  const home = { preferredCountries: [], preferredCities: [], homeCountry: "AE" };
  assert.equal(locationAllowed(home, onsite("Dubai, UAE")), true);
  assert.equal(locationAllowed(home, onsite("Riyadh, Saudi Arabia")), false);
  assert.equal(locationAllowed(home, { locationText: "Syria", locationMode: "remote" }), true);
  const gulf = { preferredCountries: ["sa", "QA"], preferredCities: [], homeCountry: "AE" };
  assert.equal(locationAllowed(gulf, onsite("Riyadh, Saudi Arabia")), true);
  assert.equal(locationAllowed(gulf, onsite("Dubai, UAE")), false); // chose countries: home no longer implied
  const anywhere = { preferredCountries: ["*"], preferredCities: [], homeCountry: null };
  assert.equal(locationAllowed(anywhere, onsite("Equatorial Guinea")), true);
  const nothing = { preferredCountries: [], preferredCities: [], homeCountry: null };
  assert.equal(locationAllowed(nothing, onsite("Dubai, UAE")), false);
  assert.equal(locationAllowed(home, onsite("Unknown place")), false);
});

test("locationAllowed: willing to relocate adds the GCC, only when no countries are chosen", () => {
  const onsite = (t: string) => ({ locationText: t, locationMode: "on_site" as const });
  const mover = { preferredCountries: [], preferredCities: [], homeCountry: "SY", willingToRelocate: true };
  assert.equal(locationAllowed(mover, onsite("Riyadh, Saudi Arabia")), true);
  assert.equal(locationAllowed(mover, onsite("Doha, Qatar")), true);
  assert.equal(locationAllowed(mover, onsite("Damascus, Syria")), true); // home still counts
  assert.equal(locationAllowed(mover, onsite("Cairo, Egypt")), false); // GCC only
  const chose = { preferredCountries: ["AE"], preferredCities: [], homeCountry: "SY", willingToRelocate: true };
  assert.equal(locationAllowed(chose, onsite("Riyadh, Saudi Arabia")), false); // their own list wins
  const stays = { preferredCountries: [], preferredCities: [], homeCountry: "SY", willingToRelocate: false };
  assert.equal(locationAllowed(stays, onsite("Riyadh, Saudi Arabia")), false);
});

test("who gets an email", () => {
  assert.equal(hasEnoughToMatch({ headline: "Accountant", skillCount: 0 }), true);
  assert.equal(hasEnoughToMatch({ headline: "  ", skillCount: 2 }), false);
  assert.equal(hasEnoughToMatch({ headline: null, skillCount: 3 }), true);
  const r = { headline: "HR Manager", skillCount: 0, emailOn: true, frequency: "weekly" as const };
  assert.equal(shouldEmail(r, MON), true);
  assert.equal(shouldEmail(r, TUE), false);
  assert.equal(shouldEmail({ ...r, emailOn: false }, MON), false);
});

test("pickJobs: threshold, known relevance, best first, newest breaks ties, cap", () => {
  const s = (id: string, score: number, relevance: number | null, createdAt: string) => ({ job: id, score, relevance, createdAt });
  const { picks, more } = pickJobs(
    [
      s("low", 59, 0.9, "2026-12-01"),
      s("unknown", 90, null, "2026-12-01"),
      s("offtopic", 90, 0.1, "2026-12-01"),
      s("a", 70, 0.5, "2026-12-01"),
      s("b", 80, 0.5, "2026-12-01"),
      s("c", 70, 0.5, "2026-12-05"),
    ],
    { minScore: 60, relevantMin: 0.2, max: 2 },
  );
  assert.deepEqual(picks.map((p) => p.job), ["b", "c"]);
  assert.equal(more, true);
});

test("ageLabel: Today, Nd, then the date", () => {
  const now = Date.parse("2026-12-08T03:00:00Z");
  assert.equal(ageLabel("2026-12-08T01:00:00Z", now, "en"), "Today");
  assert.equal(ageLabel("2026-12-02T10:00:00Z", now, "en"), "6d");
  assert.equal(ageLabel("2026-11-15T10:00:00Z", now, "en"), "15 Nov");
  assert.equal(ageLabel("2026-12-07T10:00:00Z", now, "ar"), "أمس");
  assert.equal(ageLabel("2026-12-05T10:00:00Z", now, "ar"), "منذ 3 أيام");
  assert.match(ageLabel("2026-11-15T10:00:00Z", now, "ar"), /^15 /);
});

test("experience, salary, place and company labels", () => {
  assert.equal(experienceLabel(3, 6, "en"), "3–6 years");
  assert.equal(experienceLabel(5, null, "en"), "5+ years");
  assert.equal(experienceLabel(null, 2, "en"), "Up to 2 years");
  assert.equal(experienceLabel(1, 1, "en"), "1 year");
  assert.equal(experienceLabel(null, null, "en"), null);
  assert.equal(experienceLabel(3, 6, "ar"), "3–6 سنوات خبرة");
  assert.equal(salaryLabel(12000, 15000, "AED", "month", "en"), "AED 12k–15k");
  assert.equal(salaryLabel(null, null, "AED", null, "en"), null);
  assert.equal(salaryLabel(120000, null, "SAR", "year", "en"), "From SAR 120k / year");
  assert.equal(placeLabel("Dubai, United Arab Emirates", "hybrid", "en"), "Dubai, UAE · Hybrid");
  assert.equal(placeLabel(null, "remote", "ar"), "عن بُعد");
  assert.equal(companyLabel({ companyName: "Rasm Studio", isConfidential: false }, "en"), "Rasm Studio");
  assert.equal(companyLabel({ companyName: "Gulf Talent Partners", isConfidential: true }, "en"), "Client of Gulf Talent Partners");
  assert.equal(companyLabel({ companyName: "Gulf Talent Partners", isConfidential: true }, "ar"), "عميل لدى Gulf Talent Partners");
});

test("subject lines", () => {
  assert.equal(subjectFor(["Head of HR"], "daily", "en"), "New job match: Head of HR");
  assert.equal(subjectFor(["Head of HR", "HR Manager"], "daily", "en"), "Your daily job matches: Head of HR & HR Manager");
  assert.equal(subjectFor(["Head of HR", "Employee Relations Leader", "HRBP"], "daily", "en"), "Your daily job matches: Head of HR, Employee Relations Leader & more jobs");
  assert.equal(subjectFor(["A", "B", "C"], "weekly", "en"), "Your weekly job matches: A, B & more jobs");
  assert.equal(subjectFor(["مدير موارد بشرية", "محاسب"], "daily", "ar"), "وظائف تناسبك اليوم: مدير موارد بشرية ومحاسب");
  // The same title twice is named once.
  assert.equal(subjectFor(["Accountant", "accountant ", "Auditor"], "daily", "en"), "Your daily job matches: Accountant, Auditor & more jobs");
  assert.equal(subjectFor(["Accountant", "Accountant"], "daily", "en"), "Your daily job matches: Accountant & more jobs");
  assert.equal(subjectFor(["محاسب", "محاسب"], "daily", "ar"), "وظائف تناسبك اليوم: محاسب والمزيد");
  const long = "Senior Manager of Strategic Workforce Planning and Organisational Design";
  assert.ok(subjectFor([long, long, long], "daily", "en").length < 110);
});

const job = (over: Partial<EmailJob> = {}): EmailJob => ({
  id: "job-1",
  title: "Head of HR",
  companyName: "Rasm Studio",
  isConfidential: false,
  logoUrl: null,
  experienceMin: 5,
  experienceMax: 8,
  locationText: "Dubai, United Arab Emirates",
  locationMode: "on_site",
  salaryMin: 30000,
  salaryMax: 40000,
  salaryCurrency: "AED",
  salaryPeriod: "month",
  createdAt: "2026-12-06T10:00:00Z",
  easyApply: true,
  ...over,
});

const base = {
  frequency: "daily" as const,
  firstName: "Layla",
  more: false,
  sendId: "send-1",
  unsubscribeUrl: "https://x.supabase.co/functions/v1/email-unsubscribe?t=tok",
  preferencesUrl: "https://talentsouq.it.com/email/preferences?t=tok",
  siteUrl: "https://talentsouq.it.com",
  iosUrl: "https://talentsouq.it.com/download",
  androidUrl: "https://talentsouq.it.com/download",
  logoUrl: "https://talentsouq.it.com/brand/email-logo.png",
  nudge: false,
  now: Date.parse("2026-12-08T03:00:00Z"),
};

test("renderEmail (English): card facts, Easy Apply only where it applies, links, footer", () => {
  const { subject, html, text } = renderEmail({
    ...base,
    lang: "en",
    jobs: [job(), job({ id: "job-2", title: "HR Manager", easyApply: false, isConfidential: true, companyName: "Gulf Talent", experienceMin: null, experienceMax: null })],
  });
  assert.equal(subject, "Your daily job matches: Head of HR & HR Manager");
  assert.match(html, /Hi Layla, here are job opportunities for you/);
  assert.match(html, /5–8 years/);
  assert.match(html, /Dubai, UAE/);
  assert.match(html, /AED 30k–40k/);
  assert.match(html, /Client of Gulf Talent/);
  // The confidential card's tile is the agency's initial, not "C" for "Client of".
  assert.doesNotMatch(html, /text-align:center">C<\/div>/);
  assert.equal((html.match(/>Easy Apply</g) ?? []).length, 1);
  assert.match(html, /https:\/\/talentsouq\.it\.com\/jobs\/job-1\?src=email&amp;s=send-1/);
  assert.match(html, /email-unsubscribe\?t=tok/);
  assert.match(html, /Sheikh Shuaib/);
  assert.match(html, /dir="ltr"/);
  assert.doesNotMatch(html, /See all your matches/);
  assert.match(text, /Client of Gulf Talent/);
  assert.match(text, /Unsubscribe: https:/);
});

test("renderEmail (Arabic): RTL, Arabic strings, no-name greeting, see-all and nudge", () => {
  const { subject, html } = renderEmail({ ...base, lang: "ar", firstName: null, more: true, nudge: true, jobs: [job()] });
  assert.equal(subject, "وظيفة جديدة تناسبك: Head of HR");
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /مرحباً، إليك فرص عمل تناسبك/);
  assert.match(html, /تقديم سريع/);
  assert.match(html, /عرض كل الوظائف المناسبة/);
  assert.match(html, /أضف مهاراتك/);
  assert.match(html, /إلغاء الاشتراك/);
});

test("renderEmail: the first email opens with why it came and a way to stop it", () => {
  const first = renderEmail({ ...base, lang: "en", first: true, jobs: [job()] });
  assert.match(first.html, /You're receiving job matches based on your TalentSouq profile\. <a href="https:\/\/x\.supabase\.co\/functions\/v1\/email-unsubscribe\?t=tok"[^>]*>Turn them off<\/a>/);
  assert.ok(first.html.indexOf("You're receiving") < first.html.indexOf("Hi Layla"));
  assert.match(first.text, /^You're receiving job matches based on your TalentSouq profile\. Turn them off: https:/);
  const ar = renderEmail({ ...base, lang: "ar", first: true, jobs: [job()] });
  assert.match(ar.html, /تصلك هذه الوظائف بناءً على ملفك في TalentSouq\./);
  assert.match(ar.html, />إيقافها</);
  const later = renderEmail({ ...base, lang: "en", jobs: [job()] });
  assert.doesNotMatch(later.html, /You're receiving/);
  assert.doesNotMatch(later.text, /You're receiving/);
});

test("renderEmail escapes what employers typed", () => {
  const { html } = renderEmail({ ...base, lang: "en", jobs: [job({ title: `<script>alert(1)</script>`, companyName: `"Acme" & Co` })] });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&quot;Acme&quot; &amp; Co/);
});
