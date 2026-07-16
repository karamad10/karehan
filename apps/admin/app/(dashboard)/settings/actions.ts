"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function setGenderPreferenceEnabled(formData: FormData) {
  await requireAdmin();
  const enabled = String(formData.get("enabled")) === "true";
  await supabaseAdmin()
    .from("app_settings")
    .upsert({ key: "gender_preference_enabled", value: enabled, updated_at: new Date().toISOString() });
  revalidatePath("/");
}
