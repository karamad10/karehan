"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function setJobHidden(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const hidden = String(formData.get("hidden")) === "true";
  const reason = String(formData.get("reason") ?? "") || null;
  await supabaseAdmin().from("jobs").update({ hidden_by_admin: hidden, moderation_reason: hidden ? reason : null }).eq("id", id);
  revalidatePath("/jobs");
  revalidatePath("/");
}

export async function setJobStatus(formData: FormData) {
  await requireAdmin();
  const id = String(formData.get("id"));
  const status = String(formData.get("status"));
  if (!["active", "paused", "closed"].includes(status)) return;
  await supabaseAdmin().from("jobs").update({ status: status as "active" | "paused" | "closed" }).eq("id", id);
  revalidatePath("/jobs");
  revalidatePath("/");
}
