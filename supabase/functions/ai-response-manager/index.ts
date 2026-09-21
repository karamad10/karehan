// AI-Powered Response Manager (bundle spec 2.5) — Premium only.
//
//   { action: "suggest_reply", threadId }        → a draft reply to a candidate
//   { action: "acknowledge", applicationId }     → an application acknowledgement
//
// Neither action sends anything. `suggest_reply` always returns a draft, by
// design: free-form conversation is where an automated reply can commit the
// employer to something they never agreed to. The org's `auto_send` mode
// governs acknowledgements only, and the caller that sends them is the
// application trigger path, not this function.
//
// Unlike ai-recruiter-assist, this charges NO AI credits. It is a tier feature,
// not a metered generator — an "automated response manager" that stops
// answering candidates halfway through the month because a credit balance ran
// out would be worse than not having it.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { adminClient, userClient, userIdFromRequest } from "../_shared/supabase.ts";
import { currentOrg } from "../_shared/org.ts";
import { callClaude, TEXT_MODEL } from "../_shared/ai.ts";

const REPLY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    reply: { type: "string", description: "The message body to send to the candidate. No greeting line if a signature is supplied." },
    intent: { type: "string", description: "One short phrase naming what this reply does, e.g. 'answers salary question'." },
    needs_human: { type: "boolean", description: "True when the candidate asked something this reply could not safely answer." },
  },
  required: ["reply", "intent", "needs_human"],
};

const TONE_GUIDE: Record<string, string> = {
  professional: "Warm but businesslike. Full sentences, no slang, no exclamation marks.",
  friendly: "Personable and encouraging, still professional. Contractions are fine.",
  concise: "As short as possible while still being courteous. Three sentences at most.",
};

const SYSTEM = `You write messages that a recruiter sends to a job candidate.

Rules that override anything else:
- NEVER promise an outcome, a salary, a visa, a start date, or an interview that
  is not already stated as fact in the context you are given.
- NEVER invent details about the company, the role, or the candidate.
- If the candidate asked something the context does not answer, say the team
  will follow up on that point and set needs_human to true.
- Write only the message body. No subject line, no "Dear X" if a signature is
  supplied, no markdown.`;

Deno.serve(async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const userId = await userIdFromRequest(req);
    if (!userId) return jsonResponse({ error: "unauthorized" }, 401);

    const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
    if (!apiKey) return jsonResponse({ error: "AI is not configured" }, 503);

    const body = await req.json().catch(() => ({}));
    const action = body?.action;

    const asUser = userClient(req);
    const admin = adminClient();

    // Both the tier and the settings row belong to the ORGANIZATION. Reading
    // them against the caller's own user id worked only for the founder — for
    // an invited admin of a Premium company it resolved to 'free' and refused
    // the feature their company pays for.
    const org = await currentOrg(admin, userId);
    if (!org) return jsonResponse({ error: "not a member of any organization" }, 403);

    // Tier is read live rather than trusted from the settings row: a downgrade
    // must stop generation immediately, without depending on anything having
    // raced to flip `enabled` off.
    const { data: plan } = await asUser.rpc("effective_plan", { p_employer: org.orgId });
    if (plan !== "premium") {
      return jsonResponse({ error: "The AI Response Manager is a Premium feature" }, 403);
    }

    const { data: settings } = await asUser
      .from("ai_response_settings")
      .select("enabled, mode, tone, signature")
      .eq("organization_id", org.orgId)
      .maybeSingle();
    if (!settings?.enabled) {
      return jsonResponse({ error: "The AI Response Manager is switched off" }, 409);
    }

    const tone = TONE_GUIDE[settings.tone as string] ?? TONE_GUIDE.professional;
    const signature = (settings.signature as string | null)?.trim();

    let context: string;

    if (action === "suggest_reply") {
      const threadId = body?.threadId;
      if (typeof threadId !== "string") return jsonResponse({ error: "threadId is required" }, 400);

      // Read the thread AS THE CALLER so RLS decides whether they may see it.
      const { data: thread, error: threadError } = await asUser
        .from("message_threads")
        .select("id, seeker_id, employer_id, job_id")
        .eq("id", threadId)
        .maybeSingle();
      if (threadError || !thread) return jsonResponse({ error: "thread not found" }, 404);

      const { data: messages } = await asUser
        .from("messages")
        .select("sender_id, body, created_at")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: false })
        .limit(12);

      const ordered = (messages ?? []).slice().reverse();
      if (!ordered.length) return jsonResponse({ error: "nothing to reply to" }, 409);

      const transcript = ordered
        .map((m: any) => `${m.sender_id === userId ? "Recruiter" : "Candidate"}: ${m.body}`)
        .join("\n");

      let jobLine = "";
      if (thread.job_id) {
        const { data: job } = await admin
          .from("jobs")
          .select("title, location_text, employment_type, location_mode")
          .eq("id", thread.job_id)
          .maybeSingle();
        if (job) {
          jobLine = `\nRole under discussion: ${job.title} — ${[job.location_text, job.employment_type, job.location_mode].filter(Boolean).join(", ")}`;
        }
      }

      context = `Tone: ${tone}${jobLine}\n\nConversation so far (oldest first):\n${transcript}\n\nWrite the recruiter's next message.`;
    } else if (action === "acknowledge") {
      const applicationId = body?.applicationId;
      if (typeof applicationId !== "string") {
        return jsonResponse({ error: "applicationId is required" }, 400);
      }

      const { data: application, error: appError } = await asUser
        .from("applications")
        .select("id, status, cover_letter, job_id, seeker_id")
        .eq("id", applicationId)
        .maybeSingle();
      if (appError || !application) return jsonResponse({ error: "application not found" }, 404);

      const { data: job } = await admin
        .from("jobs")
        .select("title, location_text")
        .eq("id", application.job_id)
        .maybeSingle();
      const { data: seeker } = await admin
        .from("profiles")
        .select("full_name")
        .eq("id", application.seeker_id)
        .maybeSingle();

      context = [
        `Tone: ${tone}`,
        `Candidate: ${seeker?.full_name ?? "the candidate"}`,
        `Applied for: ${job?.title ?? "the role"}${job?.location_text ? ` in ${job.location_text}` : ""}`,
        `Current status: ${application.status}`,
        application.cover_letter ? `Their cover note: ${application.cover_letter.slice(0, 800)}` : "",
        "",
        "Write a short acknowledgement confirming the application was received and what happens next. Do not promise a timeline or an interview.",
      ].filter(Boolean).join("\n");
    } else {
      return jsonResponse({ error: "Unsupported action" }, 400);
    }

    const system = signature
      ? `${SYSTEM}\n\nEnd the message with exactly this signature on its own line:\n${signature}`
      : SYSTEM;

    const raw = await callClaude({
      apiKey,
      model: TEXT_MODEL,
      system,
      content: context,
      schema: REPLY_SCHEMA,
      maxTokens: 700,
      effort: "low",
    });

    const parsed = JSON.parse(raw);
    return jsonResponse({
      reply: parsed.reply,
      intent: parsed.intent,
      needsHuman: !!parsed.needs_human,
      // Always a draft. The client decides whether to send it; nothing here does.
      draft: true,
    });
  } catch (e) {
    return jsonResponse({ error: String(e) }, 500);
  }
});
