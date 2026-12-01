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

/** The Phase 2 switches an admin may flip. Anything else posted here is ignored. */
const PHASE2_SWITCHES = ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only"] as const;

export async function setPhase2Switch(formData: FormData) {
  await requireAdmin();
  const key = String(formData.get("key"));
  if (!(PHASE2_SWITCHES as readonly string[]).includes(key)) return;
  const enabled = String(formData.get("enabled")) === "true";
  await supabaseAdmin()
    .from("app_settings")
    .upsert({ key, value: enabled, updated_at: new Date().toISOString() });
  revalidatePath("/");
}

const WEIGHT_KEYS = ["skills", "qualifications", "location_visa", "salary", "activity"] as const;

/**
 * The match score's factor weights (R2). Whole numbers 0–100; they need not
 * add up to 100, the score divides by their sum. All zero is refused: the
 * score would have nothing to weigh.
 */
export async function setMatchWeights(formData: FormData) {
  await requireAdmin();
  const weights: Record<string, number> = {};
  for (const k of WEIGHT_KEYS) {
    const n = Math.round(Number(formData.get(k)));
    weights[k] = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
  }
  if (Object.values(weights).every((v) => v === 0)) return;
  await supabaseAdmin()
    .from("app_settings")
    .upsert({ key: "match_weights", value: weights, updated_at: new Date().toISOString() });
  revalidatePath("/");
}
