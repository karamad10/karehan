// B4 · Checks every new or replaced upload (called by a database trigger on
// storage.objects, service role only). A refused file is removed and its owner
// gets a notification saying why. See _shared/upload-verdict.ts.
import { jsonResponse } from "../_shared/http.ts";
import { adminClient, isServiceRoleRequest } from "../_shared/supabase.ts";
import { kindForBucket } from "../_shared/file-check.ts";
import { verifyUpload } from "../_shared/upload-verdict.ts";
import { withOps } from "../_shared/ops.ts";

Deno.serve(withOps("check-upload", async (req) => {
  if (!isServiceRoleRequest(req)) return jsonResponse({ error: "unauthorized" }, 401);
  const body = await req.json().catch(() => null) as { bucket?: unknown; name?: unknown } | null;
  const bucket = typeof body?.bucket === "string" ? body.bucket : "";
  const name = typeof body?.name === "string" ? body.name : "";
  if (!bucket || !name) return jsonResponse({ error: "bucket and name are required" }, 400);
  if (!kindForBucket(bucket)) return jsonResponse({ skipped: true }, 200);
  const verdict = await verifyUpload(adminClient(), bucket, name);
  return jsonResponse(verdict, 200);
}));
