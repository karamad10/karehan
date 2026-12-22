"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const STORES = new Set(["play", "testflight", "both"]);

/** Add testers from a pasted list (one per line, or comma separated). Existing emails keep their date. */
export async function addTesters(formData: FormData) {
  const actor = await requireAdmin("owner");
  const store = String(formData.get("store") ?? "play");
  const emails = [
    ...new Set(
      String(formData.get("emails") ?? "")
        .split(/[\s,;]+/)
        .map((e) => e.trim().toLowerCase())
        .filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)),
    ),
  ];
  if (!emails.length) redirect("/testers?added=0");
  const { error } = await supabaseAdmin(actor.audit)
    .from("beta_testers")
    .upsert(
      emails.map((email) => ({ email, store: STORES.has(store) ? store : "play" })),
      { onConflict: "email", ignoreDuplicates: true },
    );
  if (error) redirect(`/testers?error=${encodeURIComponent(error.message)}`);
  revalidatePath("/", "layout");
  redirect(`/testers?added=${emails.length}`);
}

export async function removeTester(formData: FormData) {
  const actor = await requireAdmin("owner");
  const email = String(formData.get("email") ?? "");
  if (!email) return;
  await supabaseAdmin(actor.audit).from("beta_testers").delete().eq("email", email);
  revalidatePath("/", "layout");
}
