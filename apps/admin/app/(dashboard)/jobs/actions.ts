"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function setJobHidden(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  const hidden = String(formData.get("hidden")) === "true";
  const reason = String(formData.get("reason") ?? "") || null;
  await supabaseAdmin(actor.audit).from("jobs").update({ hidden_by_admin: hidden, moderation_reason: hidden ? reason : null }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function setJobStatus(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["active", "paused", "closed"].includes(status)) return;
  await supabaseAdmin(actor.audit).from("jobs").update({ status: status as "active" | "paused" | "closed" }).eq("id", id);
  revalidatePath("/", "layout");
}

/**
 * B5 (Q6): an admin has looked at a job that sets or mentions gender,
 * nationality, age or another protected criterion, and it can stay. The job
 * comes back to the list by itself if the employer adds a new one.
 */
export async function markCriteriaReviewed(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  await supabaseAdmin(actor.audit)
    .from("jobs")
    .update({ criteria_reviewed_at: new Date().toISOString(), criteria_reviewed_by: actor.id })
    .eq("id", id);
  revalidatePath("/", "layout");
}
