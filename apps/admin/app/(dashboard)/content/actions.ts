"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

const norm = (s: string) => s.trim().toLowerCase();

export async function createCategory(formData: FormData) {
  const actor = await requireAdmin("operations");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  await supabaseAdmin(actor.audit).from("job_categories").insert({ name, name_normalized: norm(name) });
  revalidatePath("/", "layout");
}

export async function renameCategory(formData: FormData) {
  const actor = await requireAdmin("operations");
  const id = String(formData.get("id"));
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;
  await supabaseAdmin(actor.audit).from("job_categories").update({ name, name_normalized: norm(name) }).eq("id", id);
  revalidatePath("/", "layout");
}

export async function deleteCategory(formData: FormData) {
  const actor = await requireAdmin("operations");
  const db = supabaseAdmin(actor.audit);
  const id = String(formData.get("id"));
  const { data: cat } = await db.from("job_categories").select("name").eq("id", id).single<{ name: string }>();
  if (!cat) return;
  const { count } = await db.from("jobs").select("*", { count: "exact", head: true }).eq("category", cat.name);
  if ((count ?? 0) > 0) return; // in use; no-op
  await db.from("job_categories").delete().eq("id", id);
  revalidatePath("/", "layout");
}

export async function promoteSkill(formData: FormData) {
  const actor = await requireAdmin("operations");
  await supabaseAdmin(actor.audit).from("skills").update({ is_custom: false }).eq("id", String(formData.get("id")));
  revalidatePath("/", "layout");
}

export async function deleteSkill(formData: FormData) {
  const actor = await requireAdmin("operations");
  const db = supabaseAdmin(actor.audit);
  const id = String(formData.get("id"));
  const { count } = await db.from("job_seeker_skills").select("*", { count: "exact", head: true }).eq("skill_id", id);
  if ((count ?? 0) > 0) return; // referenced; no-op
  await db.from("skills").delete().eq("id", id).eq("is_custom", true);
  revalidatePath("/", "layout");
}
