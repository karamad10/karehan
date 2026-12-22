import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { jsonResponse, preflight } from "../_shared/http.ts";
import { withOps } from "../_shared/ops.ts";
import { verifyUpload } from "../_shared/upload-verdict.ts";

/**
 * Mint a signed URL for a candidate's CV, charging one `cv_view` credit.
 *
 * The charge lives here rather than in a database trigger because reading a
 * file from storage produces no row to hang a trigger on. Putting it in the
 * function that mints the URL makes it unavoidable: the signed URL is the thing
 * of value, and there is no way to get one without being charged. A client that
 * simply declines to call this gets no CV.
 *
 * The credit is consumed AS THE CALLER (their JWT, through consume_credit's
 * auth.uid()), so quota, RLS and the 80%/100% warnings all behave exactly as
 * they do everywhere else. Only the storage read uses the service role.
 *
 * Two things were wrong here and both surfaced to the employer as the same
 * unexplained "Edge Function returned a non-2xx status code":
 *
 *  1. It looked for `<seekerId>/cv.pdf` — a guess. The real path is on
 *     `job_seeker_profiles.cv_url`, which is what lets a CV be a .docx, and
 *     most candidates have no CV at all, so the guess simply missed.
 *  2. It charged the credit BEFORE discovering that, so an employer paid a CV
 *     view for a candidate who never uploaded one.
 *
 * Every response is now JSON `{ error }` — plain text bodies are why the client
 * could not show a reason even though it looks for one.
 */
Deno.serve(withOps("cv-access", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;

  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return jsonResponse({ error: "You need to sign in again." }, 401);

    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: userData } = await admin.auth.getUser(token);
    if (!userData.user) return jsonResponse({ error: "You need to sign in again." }, 401);

    const { seekerId } = await req.json().catch(() => ({}));
    if (typeof seekerId !== "string" || !seekerId) {
      return jsonResponse({ error: "No candidate was specified." }, 400);
    }

    // Acting as the caller: consume_credit reads auth.uid(), so this both
    // charges the right organization and fails closed when they are out.
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    // The employer must already be able to see this candidate. Read as the
    // caller so RLS decides it, not this function.
    const { data: visible, error: visibleError } = await asUser
      .from("job_seeker_profiles")
      .select("profile_id")
      .eq("profile_id", seekerId)
      .maybeSingle();
    if (visibleError) return jsonResponse({ error: visibleError.message }, 403);
    if (!visible) return jsonResponse({ error: "This candidate is no longer available." }, 404);

    // The CV path is read with the service role: clients may no longer read
    // that column directly (migration 20261222090000).
    const { data: profile } = await admin
      .from("job_seeker_profiles")
      .select("cv_url")
      .eq("profile_id", seekerId)
      .maybeSingle();
    const path = typeof profile?.cv_url === "string" ? profile.cv_url.trim() : "";
    if (!path) {
      return jsonResponse(
        { error: "This candidate hasn't uploaded a CV yet. You have not been charged." },
        404,
      );
    }

    // Only ever hand out a file from this candidate's own folder, whatever the
    // profile says: the service role below would happily sign anyone's.
    if (!path.startsWith(`${seekerId}/`) || path.includes("..")) {
      return jsonResponse({ error: "This candidate's CV file is missing. You have not been charged." }, 404);
    }

    // Confirm the object is really there before spending anything. A profile
    // row can outlive its file — a failed upload, or a CV removed from the
    // other side after the search results were rendered.
    const slash = path.lastIndexOf("/");
    const folder = slash === -1 ? "" : path.slice(0, slash);
    const fileName = slash === -1 ? path : path.slice(slash + 1);
    const { data: listing } = await admin.storage.from("cvs").list(folder, { search: fileName });
    if (!listing?.some((entry) => entry.name === fileName)) {
      return jsonResponse(
        { error: "This candidate's CV file is missing. You have not been charged." },
        404,
      );
    }

    // B4: only a file that passed the upload checks is ever handed out.
    const verdict = await verifyUpload(admin, "cvs", path);
    if (!verdict.ok) {
      return jsonResponse({ error: "This CV file can't be opened safely, so it was removed. You have not been charged.", reason: verdict.reason }, 422);
    }

    const { error: creditError } = await asUser.rpc("consume_credit", {
      p_credit_type: "cv_view",
      p_amount: 1,
    });
    if (creditError) {
      // consume_credit raises check_violation when the allowance is spent.
      const spent = creditError.message?.includes("insufficient");
      return jsonResponse({ error: creditError.message ?? "Could not charge the credit." }, spent ? 402 : 400);
    }

    const { data: signed, error: signError } = await admin.storage
      .from("cvs")
      .createSignedUrl(path, 120);
    if (signError || !signed?.signedUrl) {
      return jsonResponse({ error: signError?.message ?? "Could not open this CV." }, 500);
    }

    // Audit log (B3): who opened whose CV. A logging failure must not cost the
    // employer a credit they already paid, so it never blocks the response.
    const { error: auditError } = await admin.rpc("log_audit_event", {
      p_action: "cv.opened",
      p_target_type: "candidate",
      p_target_id: seekerId,
      p_actor: userData.user.id,
      p_ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || null,
      p_user_agent: (req.headers.get("user-agent") ?? "").slice(0, 300) || null,
    });
    if (auditError) console.error("cv-access: audit log failed", auditError.message);

    return jsonResponse({ url: signed.signedUrl, fileName });
  } catch (e) {
    return jsonResponse({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
}));
