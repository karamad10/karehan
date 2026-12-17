// Daily (or Monday-only weekly) job match emails. Invoked by pg_cron at 03:00
// UTC through invoke_job_match_email(); see docs/v3-daily-job-emails-spec.md §2.
//
// Body (all optional):
//   { offset }              the page of seekers to process (100 at a time; when
//                           a page is done the next is queued through the DB)
//   { onlyUserIds: [...] }  test mode: just these users, even with the kill
//                           switch off and on any weekday
//   { preview: true }       with onlyUserIds: render and return the emails,
//                           record and send nothing
//
// Order per candidate: record the send row (its unique (user_id, run_date)
// key stops a second email if the cron fires twice), record the job rows, send
// through Resend, store the Resend id. A failed send deletes the rows so the
// next run can try again.
import { adminClient, isServiceRoleRequest } from "../_shared/supabase.ts";
import { resolveWeights, RELEVANT_MIN, scoreMatch, type MatchCandidate, type MatchTarget } from "../_shared/match-score.ts";
import {
  cityBonus,
  countryOf,
  fitLogo,
  hasEnoughToMatch,
  imageSize,
  isDue,
  locationAllowed,
  pickJobs,
  renderEmail,
  uaeDate,
  type EmailJob,
  type Frequency,
  type Lang,
  type LocationPrefs,
} from "../_shared/job-match-email.ts";

/** Seekers per invocation: well inside the function time limit (~0.5 s each). */
const PAGE = 100;
const GAP_MS = 120;
const JOB_WINDOW_DAYS = 30;
const SITE = (Deno.env.get("PUBLIC_SITE_URL") ?? "https://talentsouq.it.com").replace(/\/$/, "");
const FROM = Deno.env.get("JOB_MATCH_EMAIL_FROM") ?? "TalentSouq <jobs@talentsouq.it.com>";
const REPLY_TO = "support@talentsouq.it.com";
/** Overridable only so a local run can point at a mock. */
const RESEND_URL = Deno.env.get("RESEND_API_URL") ?? "https://api.resend.com/emails";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Settings = {
  enabled: boolean;
  minScore: number;
  maxJobs: number;
  iosUrl: string;
  androidUrl: string;
  weights: ReturnType<typeof resolveWeights>;
};

async function loadSettings(admin: ReturnType<typeof adminClient>): Promise<Settings> {
  const { data } = await admin
    .from("app_settings")
    .select("key, value")
    .in("key", [
      "job_match_email_enabled",
      "job_match_min_score",
      "job_match_max_jobs",
      "ios_store_url",
      "android_store_url",
      "match_weights",
    ]);
  const m = Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  const url = (v: unknown) => (typeof v === "string" && /^https:\/\//.test(v) ? v : `${SITE}/download`);
  return {
    enabled: m.job_match_email_enabled === true,
    minScore: num(m.job_match_min_score, 60),
    maxJobs: Math.max(1, Math.min(20, num(m.job_match_max_jobs, 10))),
    iosUrl: url(m.ios_store_url),
    androidUrl: url(m.android_store_url),
    weights: resolveWeights(m.match_weights),
  };
}

type JobRow = {
  id: string;
  title: string;
  title_ar: string | null;
  location_text: string | null;
  location_mode: "on_site" | "remote" | "hybrid" | null;
  salary_min: number | null;
  salary_max: number | null;
  salary_currency: string | null;
  salary_period: string | null;
  employment_type: string | null;
  experience_min: number | null;
  experience_max: number | null;
  experience_level: MatchTarget["experienceLevel"];
  education_level_required: MatchTarget["educationRequired"];
  apply_url: string | null;
  is_confidential: boolean;
  created_at: string;
  employer_profiles: { company_name: string | null; logo_url: string | null } | null;
  job_skills: { skills: { name: string } | null }[] | null;
};

type SeekerRow = {
  id: string;
  email: string | null;
  full_name: string | null;
  language: string | null;
  last_active_at: string | null;
  email_preferences: { job_match_email: boolean; job_match_frequency: Frequency; unsubscribe_token: string } | null;
  job_seeker_profiles: {
    headline: string | null;
    location: string | null;
    country_code: string | null;
    visa_status: MatchCandidate["visa"];
    education_level: MatchCandidate["educationLevel"];
    total_experience_years: number | null;
    desired_salary: number | null;
    desired_salary_currency: string | null;
    completeness_pct: number | null;
    preferred_countries: string[] | null;
    preferred_cities: string[] | null;
    willing_to_relocate: boolean | null;
    job_seeker_skills: { skills: { name: string } | null }[] | null;
  } | null;
};

async function loadJobs(admin: ReturnType<typeof adminClient>, now: number) {
  const since = new Date(now - JOB_WINDOW_DAYS * 86_400_000).toISOString();
  const { data, error } = await admin
    .from("jobs")
    .select(
      "id, title, title_ar, location_text, location_mode, salary_min, salary_max, salary_currency, salary_period, employment_type, experience_min, experience_max, experience_level, education_level_required, apply_url, is_confidential, created_at, employer_profiles(company_name, logo_url), job_skills(skills(name))",
    )
    .eq("status", "active")
    .eq("hidden_by_admin", false)
    .eq("is_test_data", false)
    .gte("application_deadline", uaeDate(now))
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) throw error;
  return ((data ?? []) as unknown as JobRow[]).map((j) => ({
    row: j,
    target: {
      title: j.title,
      skills: (j.job_skills ?? []).map((s) => s.skills?.name).filter((s): s is string => !!s),
      experienceMin: j.experience_min,
      experienceMax: j.experience_max,
      experienceLevel: j.experience_level,
      educationRequired: j.education_level_required,
      locationText: j.location_text,
      locationMode: j.location_mode,
      salaryMin: j.salary_min,
      salaryMax: j.salary_max,
      salaryCurrency: j.salary_currency,
      salaryPeriod: j.salary_period,
      postedAt: j.created_at,
    } satisfies MatchTarget,
  }));
}

type Logo = { url: string; width: number; height: number } | null;

/**
 * A company logo ready for the email: a small copy from Supabase's image
 * service (fitted inside a square, never cropped; format=origin because Outlook cannot show the WebP it would otherwise send) and its real size, so the
 * card can show all of it at the right shape. Email apps ignore CSS like
 * object-fit, so the size has to be known up front. Null when the logo can't
 * be fetched or measured: the card then shows the company's initial.
 */
async function measureLogo(url: string): Promise<Logo> {
  try {
    const small = url.includes("/storage/v1/object/public/")
      ? `${url.replace("/storage/v1/object/public/", "/storage/v1/render/image/public/")}${url.includes("?") ? "&" : "?"}width=184&height=184&resize=contain&format=origin`
      : url;
    const res = await fetch(small, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const size = imageSize(new Uint8Array(await res.arrayBuffer()));
    return size ? { url: small, ...size } : null;
  } catch {
    return null;
  }
}

/** One measurement per logo per run, however many candidates see it. */
function logoCache() {
  const seen = new Map<string, Promise<Logo>>();
  return (url: string | null | undefined): Promise<Logo> => {
    if (!url) return Promise.resolve(null);
    if (!seen.has(url)) seen.set(url, measureLogo(url));
    return seen.get(url)!;
  };
}

/** The company the card shows: the employer, or for a confidential posting the agency ("Client of …") with its logo. */
function asEmailJob(j: JobRow, lang: Lang, logo: Logo): EmailJob {
  const agency = j.employer_profiles;
  return {
    id: j.id,
    // The employer's Arabic title in an Arabic email, when they wrote one.
    title: lang === "ar" && j.title_ar?.trim() ? j.title_ar.trim() : j.title,
    companyName: agency?.company_name ?? null,
    isConfidential: j.is_confidential,
    logoUrl: logo?.url ?? null,
    logoWidth: logo?.width ?? null,
    logoHeight: logo?.height ?? null,
    experienceMin: j.experience_min,
    experienceMax: j.experience_max,
    locationText: j.location_text,
    locationMode: j.location_mode,
    salaryMin: j.salary_min,
    salaryMax: j.salary_max,
    salaryCurrency: j.salary_currency,
    salaryPeriod: j.salary_period,
    employmentType: j.employment_type,
    createdAt: j.created_at,
    easyApply: !j.apply_url,
  };
}

async function idsFor(admin: ReturnType<typeof adminClient>, table: string, col: string, userId: string): Promise<string[]> {
  const { data, error } = await admin.from(table).select("job_id").eq(col, userId).limit(5000);
  if (error) throw error;
  return (data ?? []).map((r: { job_id: string }) => r.job_id);
}

/** The user's unsubscribe token, creating their preferences row (defaults: on, daily) if needed. */
async function tokenFor(admin: ReturnType<typeof adminClient>, userId: string, existing: string | undefined) {
  if (existing) return existing;
  await admin.from("email_preferences").upsert({ user_id: userId }, { onConflict: "user_id", ignoreDuplicates: true });
  const { data, error } = await admin.from("email_preferences").select("unsubscribe_token").eq("user_id", userId).single();
  if (error) throw error;
  return data.unsubscribe_token as string;
}

/** Resend says "too many requests" (429) or has a hiccup (5xx): wait and try again, up to three times. */
async function sendViaResend(apiKey: string, to: string, mail: { subject: string; html: string; text: string }, unsubscribeUrl: string) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await sendOnce(apiKey, to, mail, unsubscribeUrl);
    } catch (e) {
      const status = (e as { status?: number }).status ?? 0;
      const retryable = status === 429 || status >= 500;
      if (!retryable || attempt >= 3) throw e;
      const wait = (e as { retryAfterMs?: number }).retryAfterMs ?? 1000 * attempt;
      await sleep(Math.min(wait, 10_000));
    }
  }
}

async function sendOnce(apiKey: string, to: string, mail: { subject: string; html: string; text: string }, unsubscribeUrl: string) {
  const res = await fetch(RESEND_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      from: FROM,
      to,
      reply_to: REPLY_TO,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      headers: {
        "List-Unsubscribe": `<${unsubscribeUrl}>, <mailto:${REPLY_TO}?subject=unsubscribe>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      tags: [{ name: "category", value: "job_match" }],
    }),
  });
  if (!res.ok) {
    const err = new Error(`resend ${res.status}: ${(await res.text()).slice(0, 300)}`) as Error & { status: number; retryAfterMs?: number };
    err.status = res.status;
    const after = Number(res.headers.get("retry-after"));
    if (Number.isFinite(after) && after > 0) err.retryAfterMs = after * 1000;
    throw err;
  }
  const body = await res.json();
  return (body?.id as string) ?? null;
}

Deno.serve(async (req) => {
  try {
    if (!isServiceRoleRequest(req, { header: "x-ai-match-secret", env: "AI_MATCH_SECRET" })) {
      return new Response("unauthorized", { status: 401 });
    }
    const body = (await req.json().catch(() => ({}))) as { offset?: number; onlyUserIds?: string[]; preview?: boolean };
    const testMode = Array.isArray(body.onlyUserIds) && body.onlyUserIds.length > 0;
    const preview = testMode && body.preview === true;
    const offset = Math.max(0, Math.floor(Number(body.offset) || 0));

    const admin = adminClient();
    const settings = await loadSettings(admin);
    if (!settings.enabled && !testMode) return json({ skipped: "disabled" });

    const apiKey = Deno.env.get("RESEND_API_KEY");
    if (!apiKey && !preview) return json({ error: "missing RESEND_API_KEY" }, 500);

    const now = Date.now();
    const runDate = uaeDate(now);
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!.replace(/\/$/, "");

    let q = admin
      .from("profiles")
      .select(
        "id, email, full_name, language, last_active_at, email_preferences(job_match_email, job_match_frequency, unsubscribe_token), job_seeker_profiles(headline, location, country_code, visa_status, education_level, total_experience_years, desired_salary, desired_salary_currency, completeness_pct, preferred_countries, preferred_cities, willing_to_relocate, job_seeker_skills(skills(name)))",
      )
      .eq("role", "job_seeker")
      .eq("status", "active")
      .eq("is_demo", false)
      .eq("is_test_data", false)
      .order("id");
    q = testMode ? q.in("id", body.onlyUserIds!.slice(0, 50)) : q.range(offset, offset + PAGE - 1);
    const { data: seekerData, error: seekerErr } = await q;
    if (seekerErr) throw seekerErr;
    const seekers = (seekerData ?? []) as unknown as SeekerRow[];

    // Only this page's seekers: a whole day's sends would pass the 1,000-row
    // API limit (the unique (user_id, run_date) key still guards repeats).
    const { data: sentToday } = seekers.length
      ? await admin.from("job_match_email_sends").select("user_id").eq("run_date", runDate).in("user_id", seekers.map((s) => s.id))
      : { data: [] };
    const alreadySent = new Set((sentToday ?? []).map((r: { user_id: string }) => r.user_id));

    const jobs = await loadJobs(admin, now);
    const logoFor = logoCache();
    const stats = { seekers: seekers.length, sent: 0, noMatches: 0, skipped: 0, failed: 0 };
    const previews: { userId: string; subject: string; html: string; jobs: number }[] = [];

    for (const s of seekers) {
      const p = s.job_seeker_profiles;
      const prefs = s.email_preferences;
      const on = prefs?.job_match_email ?? true;
      const frequency: Frequency = prefs?.job_match_frequency === "weekly" ? "weekly" : "daily";
      const skills = (p?.job_seeker_skills ?? []).map((x) => x.skills?.name).filter((x): x is string => !!x);

      if (!s.email || !p || !on || !hasEnoughToMatch({ headline: p.headline, skillCount: skills.length })) {
        stats.skipped++;
        continue;
      }
      if (!testMode && (!isDue(frequency, now) || alreadySent.has(s.id))) {
        stats.skipped++;
        continue;
      }

      try {
        const [applied, saved, emailed] = await Promise.all([
          idsFor(admin, "applications", "seeker_id", s.id),
          idsFor(admin, "job_bookmarks", "seeker_id", s.id),
          idsFor(admin, "job_match_email_jobs", "user_id", s.id),
        ]);
        const exclude = new Set([...applied, ...saved, ...emailed]);

        const place: LocationPrefs = {
          preferredCountries: p.preferred_countries ?? [],
          preferredCities: p.preferred_cities ?? [],
          homeCountry: p.country_code ?? countryOf(p.location),
          willingToRelocate: p.willing_to_relocate === true,
        };
        const candidate: MatchCandidate = {
          title: p.headline,
          skills,
          years: p.total_experience_years,
          educationLevel: p.education_level,
          location: p.location,
          visa: p.visa_status,
          expectedSalary: p.desired_salary,
          expectedSalaryCurrency: p.desired_salary_currency,
          lastActiveAt: s.last_active_at,
        };

        const scored = jobs
          .filter((j) => !exclude.has(j.row.id))
          .filter((j) => locationAllowed(place, { locationText: j.row.location_text, locationMode: j.row.location_mode }))
          .map((j) => {
            const m = scoreMatch(candidate, j.target, { weights: settings.weights, perspective: "seeker" });
            const bonus = cityBonus(place, { locationText: j.row.location_text, locationMode: j.row.location_mode });
            // The city bonus only reorders: a job must reach the threshold on its own score.
            return { job: j.row, raw: m.score, score: m.score + bonus, relevance: m.relevance, createdAt: j.row.created_at };
          })
          .filter((x) => x.raw >= settings.minScore);
        const { picks, more } = pickJobs(scored, { minScore: settings.minScore, relevantMin: RELEVANT_MIN, max: settings.maxJobs });
        if (!picks.length) {
          stats.noMatches++;
          continue;
        }

        const lang: Lang = s.language === "ar" ? "ar" : "en";
        const token = preview ? "preview" : await tokenFor(admin, s.id, prefs?.unsubscribe_token);
        const unsubscribeUrl = `${supabaseUrl}/functions/v1/email-unsubscribe?t=${encodeURIComponent(token)}`;
        const emailJobs = await Promise.all(picks.map(async (x) => asEmailJob(x.job, lang, await logoFor(x.job.employer_profiles?.logo_url))));
        const render = (sendId: string) =>
          renderEmail({
            lang,
            frequency,
            firstName: s.full_name?.trim().split(/\s+/)[0] ?? null,
            jobs: emailJobs,
            more,
            sendId,
            unsubscribeUrl,
            preferencesUrl: `${SITE}/email/preferences?t=${encodeURIComponent(token)}&lang=${lang}`,
            siteUrl: SITE,
            iosUrl: settings.iosUrl,
            androidUrl: settings.androidUrl,
            logoUrl: `${SITE}/brand/email-logo.png`,
            completeness: p.completeness_pct ?? 0,
            // Nothing emailed before: this is their first one.
            first: emailed.length === 0,
            now,
          });

        if (preview) {
          const mail = render("preview");
          previews.push({ userId: s.id, subject: mail.subject, html: mail.html, jobs: emailJobs.length });
          continue;
        }

        const { data: send, error: sendErr } = await admin
          .from("job_match_email_sends")
          .insert({ user_id: s.id, run_date: runDate, frequency, job_count: emailJobs.length })
          .select("id")
          .single();
        if (sendErr) {
          // 23505: this user already has today's email (a second run, or a test send).
          if ((sendErr as { code?: string }).code === "23505") {
            stats.skipped++;
            continue;
          }
          throw sendErr;
        }

        try {
          const { error: jobsErr } = await admin
            .from("job_match_email_jobs")
            .insert(emailJobs.map((j) => ({ user_id: s.id, job_id: j.id, send_id: send.id })));
          if (jobsErr) throw jobsErr;
          const resendId = await sendViaResend(apiKey!, s.email, render(send.id), unsubscribeUrl);
          await admin.from("job_match_email_sends").update({ resend_id: resendId }).eq("id", send.id);
          stats.sent++;
        } catch (e) {
          // The job rows cascade with the send row.
          await admin.from("job_match_email_sends").delete().eq("id", send.id);
          throw e;
        }
        await sleep(GAP_MS);
      } catch (e) {
        stats.failed++;
        console.error("job-match-email: user failed", s.id, e);
      }
    }

    // Only now, with this page done, queue the next one (pg_net, in the
    // background): pages run one after another, so sends stay inside
    // Resend's rate limit however many candidates there are.
    let nextOffset: number | null = null;
    if (!testMode && seekers.length === PAGE) {
      nextOffset = offset + PAGE;
      const { error } = await admin.rpc("invoke_job_match_email", { p_offset: nextOffset });
      if (error) console.error("job-match-email: could not queue the next page", nextOffset, error);
    }

    return json(preview ? { ...stats, previews } : { ...stats, offset, nextOffset, runDate });
  } catch (e) {
    console.error("job-match-email", e);
    return new Response(String(e), { status: 500 });
  }
});
