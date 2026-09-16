import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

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
 */
Deno.serve(async (req) => {
  try {
    const token = (req.headers.get("Authorization") ?? "").replace("Bearer ", "");
    if (!token) return new Response("unauthorized", { status: 401 });

    const url = Deno.env.get("SUPABASE_URL")!;
    const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

    const { data: userData } = await admin.auth.getUser(token);
    const user = userData.user;
    if (!user) return new Response("unauthorized", { status: 401 });

    const { seekerId } = await req.json().catch(() => ({}));
    if (typeof seekerId !== "string" || !seekerId) {
      return new Response("seekerId is required", { status: 400 });
    }

    // Acting as the caller: consume_credit reads auth.uid(), so this both
    // charges the right organization and fails closed when they are out.
    const asUser = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    // The employer must already be able to see this candidate. Checked as the
    // caller so RLS decides it, not this function.
    const { data: visible, error: visibleError } = await asUser
      .from("job_seeker_profiles")
      .select("profile_id")
      .eq("profile_id", seekerId)
      .maybeSingle();
    if (visibleError) return new Response(visibleError.message, { status: 403 });
    if (!visible) return new Response("candidate not found", { status: 404 });

    const { error: creditError } = await asUser.rpc("consume_credit", {
      p_credit_type: "cv_view",
      p_amount: 1,
    });
    if (creditError) {
      // consume_credit raises check_violation when the allowance is spent.
      const spent = creditError.message?.includes("insufficient");
      return new Response(creditError.message ?? "could not charge credit", {
        status: spent ? 402 : 400,
      });
    }

    const { data: signed, error: signError } = await admin.storage
      .from("cvs")
      .createSignedUrl(`${seekerId}/cv.pdf`, 120);
    if (signError || !signed?.signedUrl) {
      return new Response(signError?.message ?? "could not sign CV url", { status: 500 });
    }

    return new Response(JSON.stringify({ url: signed.signedUrl }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (e) {
    return new Response(String(e), { status: 500 });
  }
});
