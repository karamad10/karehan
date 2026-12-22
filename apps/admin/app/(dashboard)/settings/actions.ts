"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { COUNTRY_BY_CODE } from "@talentsouq/shared";
import { DEFAULT_JOB_MATCH_COUNTRIES } from "./jobMatchDefaults";

export async function setGenderPreferenceEnabled(formData: FormData) {
  const actor = await requireAdmin("owner");
  const enabled = String(formData.get("enabled")) === "true";
  await supabaseAdmin(actor.audit)
    .from("app_settings")
    .upsert({ key: "gender_preference_enabled", value: enabled, updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

/** The Phase 2 switches an admin may flip. Anything else posted here is ignored. */
const PHASE2_SWITCHES = ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only"] as const;

export async function setPhase2Switch(formData: FormData) {
  const actor = await requireAdmin("owner");
  const key = String(formData.get("key"));
  if (!(PHASE2_SWITCHES as readonly string[]).includes(key)) return;
  const enabled = String(formData.get("enabled")) === "true";
  await supabaseAdmin(actor.audit)
    .from("app_settings")
    .upsert({ key, value: enabled, updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

const WEIGHT_KEYS = ["skills", "qualifications", "location_visa", "salary", "activity"] as const;

/**
 * The match score's factor weights (R2). Whole numbers 0–100; they need not
 * add up to 100, the score divides by their sum. All zero is refused: the
 * score would have nothing to weigh.
 */
export async function setMatchWeights(formData: FormData) {
  const actor = await requireAdmin("owner");
  const weights: Record<string, number> = {};
  for (const k of WEIGHT_KEYS) {
    const n = Math.round(Number(formData.get(k)));
    weights[k] = Number.isFinite(n) ? Math.min(100, Math.max(0, n)) : 0;
  }
  if (Object.values(weights).every((v) => v === 0)) return;
  await supabaseAdmin(actor.audit)
    .from("app_settings")
    .upsert({ key: "match_weights", value: weights, updated_at: new Date().toISOString() });
  revalidatePath("/", "layout");
}

/**
 * Job match emails (v3): the kill switch, the score a job needs, how many
 * jobs one email carries, and the store links in its header (empty = the
 * website's /download page).
 */
export async function setJobMatchEmailSettings(formData: FormData) {
  const actor = await requireAdmin("owner");
  // A blank box keeps the default (Number("") would be 0).
  const int = (k: string, min: number, max: number, fallback: number) => {
    const raw = String(formData.get(k) ?? "").trim();
    const n = raw === "" ? NaN : Math.round(Number(raw));
    return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
  };
  // app_settings.value is jsonb NOT NULL: "no link" is "", never null, or the
  // whole upsert fails (and the on/off switch with it).
  const url = (k: string) => {
    const v = String(formData.get(k) ?? "").trim();
    return /^https:\/\/\S+$/.test(v) ? v : "";
  };
  // Known two-letter codes only, deduplicated; an empty box keeps the default list.
  const countries = [
    ...new Set(
      String(formData.get("countries") ?? "")
        .toUpperCase()
        .split(/[\s,]+/)
        .filter((c) => c in COUNTRY_BY_CODE),
    ),
  ];
  const now = new Date().toISOString();
  const { error } = await supabaseAdmin(actor.audit)
    .from("app_settings")
    .upsert([
      { key: "job_match_countries", value: countries.length ? countries : DEFAULT_JOB_MATCH_COUNTRIES, updated_at: now },
      { key: "job_match_email_enabled", value: String(formData.get("enabled")) === "true", updated_at: now },
      { key: "job_match_min_score", value: int("min_score", 0, 100, 60), updated_at: now },
      { key: "job_match_max_jobs", value: int("max_jobs", 1, 20, 10), updated_at: now },
      { key: "ios_store_url", value: url("ios_store_url"), updated_at: now },
      { key: "android_store_url", value: url("android_store_url"), updated_at: now },
    ]);
  if (error) throw new Error(`Couldn't save job match email settings: ${error.message}`);
  revalidatePath("/", "layout");
}
