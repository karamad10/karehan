"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/** Buckets whose first folder is the owner's user id (see the storage policies). */
const USER_BUCKETS = ["avatars", "company-logos", "company-media", "cvs", "post-images"] as const;

// A "use server" module may only export async functions; the page repeats this word.
const CONFIRM_WORD = "DELETE";

function refresh() {
  revalidatePath("/", "layout");
}

/** Mark or unmark one account (Users page and this page). Admin accounts can never be marked. */
export async function setTestAccount(formData: FormData) {
  const actor = await requireAdmin("owner");
  const id = String(formData.get("id") ?? "");
  const mark = formData.get("mark") === "true";
  if (!id) return;
  await supabaseAdmin(actor.audit)
    .from("profiles")
    .update({ is_test_data: mark, test_data_expires_at: null, test_data_label: mark ? "marked in admin" : null })
    .eq("id", id)
    .neq("role", "admin");
  refresh();
}

/** Mark many accounts at once from a pasted list of emails (one per line, or comma separated). */
export async function markEmails(formData: FormData) {
  const actor = await requireAdmin("owner");
  const emails = String(formData.get("emails") ?? "")
    .split(/[\s,;]+/)
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes("@"));
  if (!emails.length) redirect("/test-data?marked=0");
  const { data } = await supabaseAdmin(actor.audit)
    .from("profiles")
    .update({ is_test_data: true, test_data_expires_at: null, test_data_label: "marked in admin" })
    .in("email", emails)
    .neq("role", "admin")
    .select("id");
  refresh();
  redirect(`/test-data?marked=${data?.length ?? 0}&asked=${emails.length}`);
}

/** Mark or unmark a single job (for a test post on a real account). */
export async function setTestJob(formData: FormData) {
  const actor = await requireAdmin("owner");
  const id = String(formData.get("id") ?? "");
  const mark = formData.get("mark") === "true";
  if (!id) return;
  await supabaseAdmin(actor.audit)
    .from("jobs")
    .update({ is_test_data: mark, test_data_expires_at: null, test_data_label: mark ? "marked in admin" : null })
    .eq("id", id);
  refresh();
}

async function removeFolder(bucket: string, prefix: string): Promise<number> {
  const storage = supabaseAdmin().storage.from(bucket);
  let removed = 0;
  for (;;) {
    const { data, error } = await storage.list(prefix, { limit: 100 });
    if (error || !data?.length) return removed;
    const files = data.filter((entry) => entry.id).map((entry) => `${prefix}/${entry.name}`);
    const folders = data.filter((entry) => !entry.id).map((entry) => `${prefix}/${entry.name}`);
    for (const folder of folders) removed += await removeFolder(bucket, folder);
    if (!files.length) return removed;
    const { error: removeError } = await storage.remove(files);
    if (removeError) return removed;
    removed += files.length;
  }
}

/**
 * Permanently deletes every account and job marked as test data (never admins),
 * then the deleted accounts' uploaded files. Cannot be undone.
 */
export async function purgeTestData(formData: FormData) {
  const admin = await requireAdmin("owner");
  if (String(formData.get("confirm") ?? "").trim() !== CONFIRM_WORD) redirect("/test-data?error=confirm");

  const { data, error } = await supabaseAdmin(admin.audit).rpc("purge_test_data");
  if (error) redirect(`/test-data?error=${encodeURIComponent(error.message)}`);
  const result = data as { deleted_accounts: number; deleted_jobs: number; account_ids: string[] };

  let files = 0;
  for (const id of result.account_ids ?? []) {
    if (id === admin.id) continue;
    for (const bucket of USER_BUCKETS) files += await removeFolder(bucket, id);
  }

  // One summary row in the audit log (B3); each removed account also logs account.deleted.
  await supabaseAdmin(admin.audit).rpc("log_audit_event", {
    p_action: "test_data.purged",
    p_target_type: "test_data",
    p_target_id: "all",
    p_after: { deleted_accounts: result.deleted_accounts, deleted_jobs: result.deleted_jobs, files },
  });

  refresh();
  redirect(`/test-data?deleted=${result.deleted_accounts}&jobs=${result.deleted_jobs}&files=${files}`);
}
