// CV import: read the seeker's uploaded CV and return a draft of their whole
// profile — name, contact details, summary, experience, education, skills —
// for them to check and correct in the app before anything is saved.
//
//   { consent?: true } → { draft }
//
// Nothing is written to the profile here: the app shows the draft on a review
// screen and saves what the seeker confirms. Not behind the CV Match switch:
// filling in a profile from a CV is basic onboarding, not the matching feature.
// Shares CV Match's consent (job_seeker_profiles.ai_cv_consent_at) and its
// daily read allowance (cv_extractions rows), so the two together cannot be
// used to read more than ten CVs a day.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userIdFromRequest } from "../_shared/supabase.ts";
import { callClaude, CV_MODEL } from "../_shared/ai.ts";
import { cvContent, UnsupportedFormat } from "../_shared/cv-read.ts";
import { withOps } from "../_shared/ops.ts";
import { verifyUpload } from "../_shared/upload-verdict.ts";
import { scrubDeep } from "../_shared/ai-guard.ts";
import { cleanDraft, IMPORT_SCHEMA, SYSTEM, type ImportDraft } from "../_shared/cv-import-prompt.ts";

const DAILY_READS = 10;

// ── handler ─────────────────────────────────────────────────────────────────

Deno.serve(withOps("cv-import", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    const admin = adminClient();
    const { data: me } = await admin.from("profiles").select("role").eq("id", userId).maybeSingle();
    if (me?.role !== "job_seeker") return jsonResponse({ error: "seekers_only" }, 403);

    const body = await req.json().catch(() => ({}));
    const { data: seeker } = await admin
      .from("job_seeker_profiles")
      .select("cv_url, ai_cv_consent_at")
      .eq("profile_id", userId)
      .maybeSingle<{ cv_url: string | null; ai_cv_consent_at: string | null }>();
    if (!seeker) return jsonResponse({ error: "no_profile" }, 400);

    if (!seeker.ai_cv_consent_at) {
      if (body?.consent !== true) return jsonResponse({ error: "consent_required" }, 400);
      await admin.from("job_seeker_profiles").update({ ai_cv_consent_at: new Date().toISOString() }).eq("profile_id", userId);
    }

    const path = seeker.cv_url;
    if (!path || !path.startsWith(`${userId}/`)) return jsonResponse({ error: "no_cv" }, 400);

    const since = new Date(Date.now() - 864e5).toISOString();
    const { count } = await admin
      .from("cv_extractions")
      .select("id", { count: "exact", head: true })
      .eq("profile_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= DAILY_READS) return jsonResponse({ error: "rate_limited" }, 429);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return jsonResponse({ error: "ai_unavailable" }, 503);

    const verdict = await verifyUpload(admin, "cvs", path); // B4: never read a refused file
    if (!verdict.ok) {
      if (verdict.reason === "missing") return jsonResponse({ error: "cv_missing" }, 400);
      return jsonResponse({ error: "file_refused", reason: verdict.reason, message: verdict.message }, 422);
    }
    const { data: file, error: dlError } = await admin.storage.from("cvs").download(path);
    if (dlError || !file) return jsonResponse({ error: "cv_missing" }, 400);
    const ext = path.slice(path.lastIndexOf(".") + 1).toLowerCase();

    let content: unknown[];
    try {
      content = await cvContent(new Uint8Array(await file.arrayBuffer()), ext, "Read this CV and fill in the profile fields.");
    } catch (e) {
      if (e instanceof UnsupportedFormat) return jsonResponse({ error: "unsupported_format" }, 415);
      throw e;
    }

    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(await callClaude({
        apiKey,
        model: CV_MODEL,
        system: SYSTEM,
        content,
        schema: IMPORT_SCHEMA,
        maxTokens: 8000,
        effort: "low",
        timeoutMs: 60_000,
      }));
    } catch (e) {
      console.error("cv-import read", e);
      return jsonResponse({ error: "ai_unavailable" }, 503);
    }
    if (parsed.isCv === false) return jsonResponse({ error: "not_a_cv" }, 422);

    const draft = cleanDraft(scrubDeep(parsed)); // B5: hidden instructions in a CV never reach the profile
    // Counted against the daily allowance. The `import:` prefix keeps CV
    // Match's cache (keyed on the plain file path) from mistaking it for a read
    // in its own shape.
    await admin.from("cv_extractions").insert({
      profile_id: userId,
      file_path: `import:${path}`,
      extracted: draft,
      model: CV_MODEL,
    });

    return jsonResponse({ draft });
  } catch (e) {
    console.error("cv-import", e);
    return jsonResponse({ error: "server_error" }, 500);
  }
}));
