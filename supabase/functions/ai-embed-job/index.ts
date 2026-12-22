// Embed a job's title+description (Voyage) so the weekly matcher can rank
// seekers against it. Two modes:
//   { jobId }            → embed one job (called by the jobs insert/update trigger)
//   { backfill: true }   → embed active jobs still missing an embedding (bounded)
import { adminClient, isServiceRoleRequest } from "../_shared/supabase.ts";
import { embedMany } from "../_shared/ai.ts";
import { logOpsEvent, withOps } from "../_shared/ops.ts";

const BACKFILL_LIMIT = 200;

function jobText(j: { title?: string | null; description?: string | null }): string {
  return [j.title, j.description].filter(Boolean).join("\n\n").slice(0, 8000);
}

Deno.serve(withOps("ai-embed-job", async (req) => {
  try {
    // Fails CLOSED. See isServiceRoleRequest(): the old `if (secret && ...)`
    // guard disappeared entirely whenever AI_EMBED_SECRET was unset.
    if (!isServiceRoleRequest(req, { header: "x-ai-embed-secret", env: "AI_EMBED_SECRET" })) {
      return new Response("unauthorized", { status: 401 });
    }
    const voyageKey = Deno.env.get("VOYAGEAI_API_KEY");
    if (!voyageKey) return new Response("missing VOYAGEAI_API_KEY", { status: 500 });

    const admin = adminClient();
    const payload = await req.json().catch(() => ({}));

    // Trigger payloads arrive as { record: <new row> } or { jobId }.
    const jobId: string | undefined = payload.jobId ?? payload.record?.id;

    let targets: { id: string; title: string | null; description: string | null }[] = [];
    if (payload.backfill) {
      const { data } = await admin
        .from("jobs")
        .select("id, title, description")
        .eq("status", "active")
        .is("embedding", null)
        .limit(BACKFILL_LIMIT);
      targets = data ?? [];
    } else if (jobId) {
      const { data } = await admin.from("jobs").select("id, title, description").eq("id", jobId).single();
      if (data) targets = [data];
    } else {
      return new Response("no jobId or backfill flag", { status: 400 });
    }

    let embedded = 0;
    if (targets.length) {
      try {
        const vectors = await embedMany(voyageKey, targets.map(jobText));
        const now = new Date().toISOString();
        for (let i = 0; i < targets.length; i++) {
          const { error } = await admin.from("jobs").update({
            embedding: JSON.stringify(vectors[i]),
            embedding_updated_at: now,
          }).eq("id", targets[i].id);
          if (error) await logOpsEvent("ai-embed-job", "save embedding failed", { jobId: targets[i].id, error: error.message });
          else embedded++;
        }
      } catch (e) {
        await logOpsEvent("ai-embed-job", "embedding request failed", { jobs: targets.length, error: String(e) });
      }
    }

    return new Response(JSON.stringify({ embedded }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-embed-job", e);
    return new Response(String(e), { status: 500 });
  }
}));
