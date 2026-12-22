"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * Acting on a report (App Store guideline 1.2: the developer acts on reports
 * within 24 hours by removing the content and ejecting the user who posted it).
 *
 * Every action closes all open reports on the same content, so the queue
 * doesn't keep showing something already dealt with.
 */
async function closeReports(targetType: string, targetId: string, status: "actioned" | "dismissed", note: string) {
  await supabaseAdmin()
    .from("content_reports")
    .update({ status, admin_note: note, resolved_at: new Date().toISOString() })
    .eq("target_type", targetType)
    .eq("target_id", targetId)
    .eq("status", "open");
}

function read(formData: FormData) {
  return {
    targetType: String(formData.get("target_type")),
    targetId: String(formData.get("target_id")),
    targetUserId: String(formData.get("target_user_id") ?? ""),
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

/** Remove the reported content: hide a post or job, delete a message. */
export async function removeContent(formData: FormData) {
  const actor = await requireAdmin("operations");
  const { targetType, targetId } = read(formData);
  const db = supabaseAdmin(actor.audit);
  const reason = "Removed after a report";
  if (targetType === "post") {
    await db.from("posts").update({ hidden_by_admin: true, moderation_reason: reason }).eq("id", targetId);
  } else if (targetType === "job") {
    await db.from("jobs").update({ hidden_by_admin: true, moderation_reason: reason }).eq("id", targetId);
  } else if (targetType === "message") {
    await db.from("messages").delete().eq("id", targetId);
  } else {
    return; // Profiles and conversations: suspend the user instead.
  }
  await closeReports(targetType, targetId, "actioned", reason);
  refresh();
}

/** Suspend the person responsible. They're signed out of the app's content. */
export async function suspendUser(formData: FormData) {
  const actor = await requireAdmin("operations");
  const { targetType, targetId, targetUserId } = read(formData);
  if (!targetUserId) return;
  await supabaseAdmin(actor.audit).from("profiles").update({ status: "suspended" }).eq("id", targetUserId);
  await closeReports(targetType, targetId, "actioned", "User suspended");
  revalidatePath("/", "layout");
  refresh();
}

/** Nothing wrong: close the report without action. */
export async function dismissReport(formData: FormData) {
  await requireAdmin("operations");
  const { targetType, targetId } = read(formData);
  await closeReports(targetType, targetId, "dismissed", "No action needed");
  refresh();
}
