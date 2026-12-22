// Removes the stored files of deleted accounts (B10 / K123).
// Called by the database (a trigger when an account is deleted, and pg_cron
// every night) with the service role; nobody else may call it. SQL can only
// delete a file's record, so the file itself has to go through the Storage API.
import { jsonResponse, preflight } from "../_shared/http.ts";
import { withOps } from "../_shared/ops.ts";
import { adminClient, isServiceRoleRequest } from "../_shared/supabase.ts";

Deno.serve(withOps("purge-files", async (req) => {
  const pre = preflight(req);
  if (pre) return pre;
  if (!isServiceRoleRequest(req)) return jsonResponse({ error: "unauthorized" }, 401);

  const admin = adminClient();
  let removed = 0;
  // Each round removes up to 500 files; ten rounds is far more than any account has.
  for (let round = 0; round < 10; round++) {
    const { data, error } = await admin.rpc("files_to_purge", { p_limit: 500 });
    if (error) throw new Error(`files_to_purge: ${error.message}`);
    const files = (data ?? []) as { bucket: string; path: string }[];
    if (files.length === 0) return jsonResponse({ removed });
    const byBucket = new Map<string, string[]>();
    for (const f of files) byBucket.set(f.bucket, [...(byBucket.get(f.bucket) ?? []), f.path]);
    let gone = 0;
    for (const [bucket, paths] of byBucket) {
      const { data: done, error: removeError } = await admin.storage.from(bucket).remove(paths);
      if (removeError) throw new Error(`remove from ${bucket}: ${removeError.message}`);
      gone += done?.length ?? 0;
    }
    removed += gone;
    // Nothing went although files were listed: stop, and let the error show up in monitoring.
    if (gone === 0) throw new Error(`${files.length} file(s) could not be removed`);
  }
  return jsonResponse({ removed });
}));
