// Run: node --test supabase/functions/_shared/job-match-email.test.ts (Node 22.6+ strips the types).
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  companyLabel,
  employmentLabel,
  fitLogo,
  imageSize,
  countryOf,
  experienceLabel,
  hasEnoughToMatch,
  isDue,
  locationAllowed,
  pickJobs,
  placeLabel,
  postedLabel,
  renderEmail,
  salaryLabel,
  shouldEmail,
  subjectFor,
  tidyTitle,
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

test("postedLabel: today, yesterday, N days ago, then the date", () => {
  const now = Date.parse("2026-12-08T03:00:00Z");
  assert.equal(postedLabel("2026-12-08T01:00:00Z", now, "en"), "Posted today");
  assert.equal(postedLabel("2026-12-07T10:00:00Z", now, "en"), "Posted yesterday");
  assert.equal(postedLabel("2026-12-02T10:00:00Z", now, "en"), "Posted 6 days ago");
  assert.equal(postedLabel("2026-11-05T10:00:00Z", now, "en"), "Posted 5 Nov");
  assert.equal(postedLabel("2026-12-07T10:00:00Z", now, "ar"), "نُشرت أمس");
  assert.equal(postedLabel("2026-12-05T10:00:00Z", now, "ar"), "نُشرت منذ 3 أيام");
});

test("tidyTitle: one capitalisation style, acronyms and Arabic kept", () => {
  assert.equal(tidyTitle("Senior manager accountant"), "Senior Manager Accountant");
  assert.equal(tidyTitle("SENIOR ACCOUNTANT"), "Senior Accountant");
  assert.equal(tidyTitle("HEAD OF HR"), "Head of HR");
  assert.equal(tidyTitle("head of HR"), "Head of HR");
  assert.equal(tidyTitle("iOS developer"), "iOS Developer");
  assert.equal(tidyTitle("full-stack engineer (remote)"), "Full-Stack Engineer (Remote)");
  assert.equal(tidyTitle("  Audit   "), "Audit");
  assert.equal(tidyTitle("مدير موارد بشرية"), "مدير موارد بشرية");
});

test("logos: size read from the file, fitted without cropping", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  png.set([0, 0, 5, 37], 16); // 1317
  png.set([0, 0, 3, 46], 20); // 814
  assert.deepEqual(imageSize(png), { width: 1317, height: 814 });
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, 0, 200, 1, 44, 3, 0, 0]);
  assert.deepEqual(imageSize(jpg), { width: 300, height: 200 });
  assert.equal(imageSize(new Uint8Array([1, 2, 3])), null);
  assert.deepEqual(fitLogo(1317, 814, 46), { width: 46, height: 28 });
  assert.deepEqual(fitLogo(100, 400, 46), { width: 12, height: 46 });
});

test("experience, salary, place and company labels", () => {
  assert.equal(experienceLabel(3, 6, "en"), "3–6 years");
  assert.equal(experienceLabel(5, null, "en"), "5+ years");
  assert.equal(experienceLabel(null, 2, "en"), "Up to 2 years");
  assert.equal(experienceLabel(1, 1, "en"), "1 year");
  assert.equal(experienceLabel(null, null, "en"), null);
  assert.equal(experienceLabel(3, 6, "ar"), "3–6 سنوات خبرة");
  assert.equal(salaryLabel(12000, 15000, "AED", "month", "en"), "AED 12k–15k / month");
  assert.equal(salaryLabel(12000, 15000, "AED", "month", "ar"), "AED 12k–15k شهرياً");
  assert.equal(salaryLabel(12000, 15000, "AED", "", "en"), "AED 12k–15k");
  assert.equal(employmentLabel("full_time", "en"), "Full-time");
  assert.equal(employmentLabel("contract", "ar"), "عقد مؤقت");
  assert.equal(employmentLabel(null, "en"), null);
  assert.equal(salaryLabel(null, null, "AED", null, "en"), null);
  assert.equal(salaryLabel(120000, null, "SAR", "year", "en"), "From SAR 120k / year");
  assert.equal(placeLabel("Dubai, United Arab Emirates", "hybrid", "en"), "Dubai, UAE · Hybrid");
  assert.equal(placeLabel(null, "remote", "ar"), "عن بُعد");
  assert.equal(companyLabel({ companyName: "Rasm Studio", isConfidential: false }, "en"), "Rasm Studio");
  assert.equal(companyLabel({ companyName: "Gulf Talent Partners", isConfidential: true }, "en"), "Client of Gulf Talent Partners");
  assert.equal(companyLabel({ companyName: "Gulf Talent Partners", isConfidential: true }, "ar"), "عميل لدى Gulf Talent Partners");
});

test("subject lines: name and count", () => {
  assert.equal(subjectFor(2, "Sherihan", "daily", "en"), "Sherihan, 2 new jobs match your profile");
  assert.equal(subjectFor(1, "Sherihan", "daily", "en"), "Sherihan, 1 new job matches your profile");
  assert.equal(subjectFor(3, null, "daily", "en"), "3 new jobs match your profile");
  assert.equal(subjectFor(5, "Layla", "weekly", "en"), "Layla, 5 new jobs match your profile this week");
  assert.equal(subjectFor(2, "ليلى", "daily", "ar"), "ليلى، وظيفتان جديدتان تناسب ملفك");
  assert.equal(subjectFor(3, null, "daily", "ar"), "3 وظائف جديدة تناسب ملفك");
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
  now: Date.parse("2026-12-08T03:00:00Z"),
};

test("renderEmail (English): personal subject, card facts, buttons, profile box, footer", () => {
  const { subject, html, text } = renderEmail({
    ...base,
    lang: "en",
    jobs: [
      job({ title: "senior manager accountant", employmentType: "full_time", logoUrl: "https://x/logo.png", logoWidth: 1317, logoHeight: 814 }),
      job({ id: "job-2", title: "HR Manager", easyApply: false, isConfidential: true, companyName: "Gulf Talent", experienceMin: null, experienceMax: null }),
    ],
  });
  assert.equal(subject, "Layla, 2 new jobs match your profile");
  assert.match(html, /Hi Layla,/);
  assert.match(html, /We found 2 new jobs that match your profile\./);
  assert.match(html, />Senior Manager Accountant</);
  assert.match(html, /5–8 years/);
  assert.match(html, /Full-time/);
  assert.match(html, /Dubai, UAE/);
  assert.match(html, /AED 30k–40k \/ month/);
  assert.match(html, /Posted 2 days ago/);
  assert.match(html, /Client of Gulf Talent/);
  // The wide logo keeps its shape: 46 wide, 28 high, nothing cropped.
  assert.match(html, /<img src="https:\/\/x\/logo\.png" width="46" height="28"/);
  assert.doesNotMatch(html, /object-fit/);
  // The confidential card's tile is the agency's initial, not "C" for "Client of".
  assert.match(html, />G<\/span>/);
  assert.equal((html.match(/>Easy Apply</g) ?? []).length, 1);
  assert.equal((html.match(/>View job</g) ?? []).length, 1);
  assert.match(html, /https:\/\/talentsouq\.it\.com\/jobs\/job-1\?src=email&amp;s=send-1/);
  assert.match(html, />Explore more jobs</);
  assert.match(html, /Better profile\. Better matches\./);
  assert.match(html, /seeker\/profile\?src=email/);
  assert.match(html, />Update my profile</);
  assert.doesNotMatch(html, /% complete/);
  // Footer: store badges, unsubscribe, preferences, privacy, contact, copyright.
  assert.match(html, /badges\/app-store-en\.png/);
  assert.match(html, /badges\/google-play-en\.png/);
  assert.match(html, /Manage notification preferences/);
  assert.match(html, /email-unsubscribe\?t=tok/);
  assert.match(html, /\/privacy/);
  assert.match(html, /support@talentsouq\.it\.com/);
  assert.match(html, /Sheikh Shuaib/);
  assert.match(html, /© 2026 TalentSouq/);
  // Unsubscribe lives only in the footer, after the jobs.
  assert.ok(html.indexOf("email-unsubscribe") > html.indexOf("Explore more jobs"));
  assert.match(text, /Client of Gulf Talent/);
  assert.match(text, /Unsubscribe: https:/);
});

test("renderEmail (Arabic): RTL, Arabic strings, no-name greeting, profile percentage", () => {
  const { subject, html } = renderEmail({ ...base, lang: "ar", firstName: null, completeness: 45, jobs: [job()] });
  assert.equal(subject, "وظيفة جديدة تناسب ملفك");
  assert.match(html, /<html lang="ar" dir="rtl">/);
  assert.match(html, /مرحباً،/);
  assert.match(html, /تقديم سريع/);
  assert.match(html, /استكشف المزيد من الوظائف/);
  assert.match(html, /اكتمل ملفك بنسبة 45%/);
  assert.match(html, /google-play-ar\.png/);
  assert.match(html, /إلغاء الاشتراك/);
});

test("renderEmail: the first email says why it came, without an unsubscribe link at the top", () => {
  const first = renderEmail({ ...base, lang: "en", first: true, jobs: [job()] });
  assert.match(first.html, /You&#39;re receiving job matches based on your TalentSouq profile\./);
  assert.ok(first.html.indexOf("You&#39;re receiving") < first.html.indexOf("email-unsubscribe"));
  assert.ok(first.html.indexOf("email-unsubscribe") > first.html.indexOf("Update my profile"));
  const later = renderEmail({ ...base, lang: "en", jobs: [job()] });
  assert.doesNotMatch(later.html, /You&#39;re receiving/);
  assert.doesNotMatch(later.text, /You're receiving/);
});

test("renderEmail escapes what employers typed", () => {
  const { html } = renderEmail({ ...base, lang: "en", jobs: [job({ title: `<script>alert(1)</script>`, companyName: `"Acme" & Co` })] });
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /&quot;Acme&quot; &amp; Co/);
});
