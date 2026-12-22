"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function setUserStatus(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  const status = String(formData.get("status")); // "active" | "suspended"
  if (status !== "active" && status !== "suspended") return;
  await supabaseAdmin(actor.audit).from("profiles").update({ status }).eq("id", id);
  revalidatePath("/", "layout");
}

/**
 * Mark an employer as vetted by TRIOVATE (employer_profiles.license_verified).
 * The interim verification process at launch: manual, admin-only, no
 * self-serve. A database trigger stops anyone but the service role from
 * changing the flag.
 */
export async function setEmployerVerified(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  const verified = String(formData.get("verified")) === "true";
  await supabaseAdmin(actor.audit).from("employer_profiles").update({ license_verified: verified }).eq("profile_id", id);
  revalidatePath("/", "layout");
}
