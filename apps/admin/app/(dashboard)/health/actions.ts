"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { compareAppVersions, isAppVersion } from "@talentsouq/shared";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

/**
 * The two safety switches the mobile app reads through get_app_status():
 *  - maintenance: replaces every screen in the app with a "we'll be right back" page (admins still get in)
 *  - app_versions: below min_* the app is blocked with a store link; below latest_* it shows an update banner
 * Every write sets updated_by, so the audit trigger records which admin flipped it.
 */

function done(status: string): never {
  revalidatePath("/", "layout");
  // `at` gives the technical-checks section a fresh key, so the page shows its
  // "Running checks…" placeholder at once instead of holding the button on
  // "Saving…" until every slow probe has answered.
  redirect(`/health?switch=${encodeURIComponent(status)}&at=${Date.now()}#app-switches`);
}

const maintenanceSchema = z.object({
  enabled: z.enum(["on", "off"]),
  confirm: z.string().optional(),
  message_en: z.string().trim().max(300),
  message_ar: z.string().trim().max(300),
});

export async function saveMaintenance(formData: FormData) {
  const admin = await requireAdmin("owner");
  const parsed = maintenanceSchema.safeParse({
    enabled: formData.get("enabled"),
    confirm: formData.get("confirm") ?? undefined,
    message_en: formData.get("message_en") ?? "",
    message_ar: formData.get("message_ar") ?? "",
  });
  if (!parsed.success) done("invalid-maintenance");
  const { enabled, confirm, message_en, message_ar } = parsed.data;
  // Turning maintenance ON locks every user out of the app, so it needs an explicit tick.
  if (enabled === "on" && confirm !== "yes") done("confirm-required");

  const { error } = await supabaseAdmin(admin.audit)
    .from("app_settings")
    .upsert({
      key: "maintenance",
      value: { enabled: enabled === "on", message_en, message_ar },
      updated_by: admin.id,
      updated_at: new Date().toISOString(),
    });
  if (error) done("save-failed");
  done(enabled === "on" ? "maintenance-on" : "maintenance-off");
}

const PLATFORM_FIELDS = ["min_ios", "latest_ios", "min_android", "latest_android"] as const;

export async function saveAppVersions(formData: FormData) {
  const admin = await requireAdmin("owner");
  const values = Object.fromEntries(
    PLATFORM_FIELDS.map((f) => [f, String(formData.get(f) ?? "").trim()]),
  ) as Record<(typeof PLATFORM_FIELDS)[number], string>;

  if (!PLATFORM_FIELDS.every((f) => isAppVersion(values[f]))) done("invalid-version");
  if (compareAppVersions(values.min_ios, values.latest_ios) > 0 || compareAppVersions(values.min_android, values.latest_android) > 0) {
    done("min-above-latest");
  }
  if (formData.get("confirm") !== "yes") done("confirm-required");

  const { error } = await supabaseAdmin(admin.audit)
    .from("app_settings")
    .upsert({ key: "app_versions", value: values, updated_by: admin.id, updated_at: new Date().toISOString() });
  if (error) done("save-failed");
  done("versions-saved");
}
