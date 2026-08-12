// Embed a job's title+description (Voyage) so the weekly matcher can rank
// seekers against it. Two modes:
//   { jobId }            → embed one job (called by the jobs insert/update trigger)
//   { backfill: true }   → embed active jobs still missing an embedding (bounded)
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const BACKFILL_LIMIT = 200;

async function embed(voyageKey: string, text: string): Promise<number[]> {
  const res = await fetch("https://api.voyageai.com/v1/embeddings", {
    method: "POST",
    headers: { authorization: `Bearer ${voyageKey}`, "content-type": "application/json" },
    body: JSON.stringify({ input: [text], model: "voyage-3", input_type: "document" }),
  });
  if (!res.ok) throw new Error(`voyage ${res.status}: ${await res.text()}`);
  const body = await res.json();
  const vec = body?.data?.[0]?.embedding;
  if (!Array.isArray(vec)) throw new Error("voyage returned no embedding");
  return vec;
}

function jobText(j: { title?: string | null; description?: string | null }): string {
  return [j.title, j.description].filter(Boolean).join("\n\n").slice(0, 8000);
}

Deno.serve(async (req) => {
  try {
    const secret = Deno.env.get("AI_EMBED_SECRET");
    if (secret && req.headers.get("x-ai-embed-secret") !== secret) {
      return new Response("unauthorized", { status: 401 });
    }
    const voyageKey = Deno.env.get("VOYAGEAI_API_KEY");
    if (!voyageKey) return new Response("missing VOYAGEAI_API_KEY", { status: 500 });

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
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
    for (const j of targets) {
      try {
        const vector = await embed(voyageKey, jobText(j));
        await admin.from("jobs").update({
          embedding: JSON.stringify(vector),
          embedding_updated_at: new Date().toISOString(),
        }).eq("id", j.id);
        embedded++;
      } catch (e) {
        console.error("embed job failed", j.id, e);
      }
    }

    return new Response(JSON.stringify({ embedded }), { status: 200, headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error("ai-embed-job", e);
    return new Response(String(e), { status: 500 });
  }
});
