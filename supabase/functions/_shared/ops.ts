// Production failure log. Every Edge Function is wrapped in withOps(), which
// records thrown errors and 5xx responses in public.ops_events. The ops-health
// function counts recent rows, and the external monitor alerts on them.
// Logging must never break the function it watches, so every error here is
// swallowed after a console line.
import { adminClient } from "./supabase.ts";

export type OpsLevel = "error" | "warn";

export async function logOpsEvent(
  source: string,
  message: string,
  detail: Record<string, unknown> = {},
  level: OpsLevel = "error",
): Promise<void> {
  try {
    const { error } = await adminClient().from("ops_events").insert({
      source,
      level,
      message: message.slice(0, 500),
      detail,
    });
    if (error) console.error("ops_events insert failed", error.message);
  } catch (e) {
    console.error("ops_events insert threw", e);
  }
}

/** Wrap a Deno.serve handler so its crashes and 5xx responses are logged. */
export function withOps(source: string, handler: (req: Request) => Response | Promise<Response>) {
  return async (req: Request): Promise<Response> => {
    try {
      const res = await handler(req);
      if (res.status >= 500) {
        const body = await res.clone().text().catch(() => "");
        await logOpsEvent(source, `responded ${res.status}`, { body: body.slice(0, 300) });
      }
      return res;
    } catch (e) {
      await logOpsEvent(source, "unhandled error", { error: String(e).slice(0, 500) });
      return new Response(JSON.stringify({ error: "internal error" }), {
        status: 500,
        headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" },
      });
    }
  };
}
