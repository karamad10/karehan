// B4: one place that decides whether a stored file may be used. Called by the
// check-upload function right after an upload, and by every function that
// reads a CV, so a file is never used before it has passed the checks.
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { checkFile, kindForBucket, messageFor } from "./file-check.ts";
import { scan, scannerRequired } from "./scanner.ts";

export type Verdict =
  | { ok: true }
  | { ok: false; reason: string; message: string };

export async function verifyUpload(admin: SupabaseClient, bucket: string, name: string): Promise<Verdict> {
  const kind = kindForBucket(bucket);
  if (!kind) return { ok: true };

  const { data: rows, error } = await admin.rpc("upload_verdict", { p_bucket: bucket, p_name: name });
  if (error) throw new Error(`upload_verdict: ${error.message}`);
  const v = (rows ?? [])[0] as { present: boolean; version: string; owner_id: string | null; verdict: string | null; reason: string | null } | undefined;
  if (!v?.present) return { ok: false, reason: "missing", message: "The file is no longer there." };
  if (v.verdict === "clean") return { ok: true };
  if (v.verdict === "rejected") return { ok: false, reason: v.reason ?? "not_allowed", message: messageFor(v.reason ?? "not_allowed") };

  const { data: blob, error: dlError } = await admin.storage.from(bucket).download(name);
  if (dlError || !blob) throw new Error(`download ${bucket}/${name}: ${dlError?.message}`);
  const bytes = new Uint8Array(await blob.arrayBuffer());

  let result = await checkFile(bytes, name, kind);
  let detail: string | null = null;
  if (result.ok) {
    const s = await scan(bytes, name);
    if (s.status === "infected") {
      result = { ok: false, reason: "infected", message: messageFor("infected") };
      detail = s.signature;
    } else if (s.status === "unavailable") {
      console.error(`scanner unavailable for ${bucket}/${name}: ${s.error}`);
      if (scannerRequired()) {
        // Not a verdict: try again on the next read instead of blaming the file.
        return { ok: false, reason: "scanner_unavailable", message: "We couldn't check this file just now. Please try again in a few minutes." };
      }
      detail = `strict checks only (scanner: ${s.error})`;
    } else if (s.status === "clean") {
      detail = `scanned: ${s.engine}`;
    }
  }

  const { error: recError } = await admin.rpc("record_upload_check", {
    p_bucket: bucket,
    p_name: name,
    p_version: v.version,
    p_owner: v.owner_id,
    p_verdict: result.ok ? "clean" : "rejected",
    p_reason: result.ok ? null : result.reason,
    p_detail: detail,
    p_message: result.ok ? null : result.message,
  });
  if (recError) throw new Error(`record_upload_check: ${recError.message}`);

  if (!result.ok) {
    const { error: rmError } = await admin.storage.from(bucket).remove([name]);
    if (rmError) console.error(`could not remove refused file ${bucket}/${name}: ${rmError.message}`);
    return { ok: false, reason: result.reason, message: result.message };
  }
  return { ok: true };
}
