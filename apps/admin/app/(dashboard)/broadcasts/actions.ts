"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/requireAdmin";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { segmentRoles, type Segment } from "@talentsouq/shared";

const schema = z.object({
  title: z.string().min(1).max(120),
  body: z.string().min(1).max(500),
  segment: z.enum(["all", "seekers", "employers"]),
});

export async function sendBroadcast(formData: FormData) {
  const admin = await requireAdmin("owner");
  const parsed = schema.safeParse({
    title: formData.get("title"), body: formData.get("body"), segment: formData.get("segment"),
  });
  if (!parsed.success) return;
  const { title, body, segment } = parsed.data;
  const db = supabaseAdmin(admin.audit);

  const roles = segmentRoles(segment as Segment);
  const { data: targetsRaw } = await db.from("profiles").select("id").in("role", roles);
  type TargetRow = { id: string };
  const targets = (targetsRaw ?? []) as TargetRow[];
  const rows = targets.map((t) => ({ user_id: t.id, type: "broadcast" as const, title, body, data: {} }));
  // Bulk-insert in chunks; the invoke_send_push trigger fans out push per row.
  let sent = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const { data: inserted, error } = await db.from("notifications").insert(rows.slice(i, i + 500)).select("id");
    if (error) throw new Error(`Broadcast failed: ${error.message}`);
    sent += inserted?.length ?? 0;
  }
  await db.from("broadcasts").insert({ title, body, segment, sent_count: sent, created_by: admin.id });
  revalidatePath("/", "layout");
}
