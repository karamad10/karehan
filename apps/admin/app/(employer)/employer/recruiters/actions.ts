"use server";
import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import type { OrgRole } from "@talentsouq/shared";
import { requireEmployer, requirePermission } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { payload } from "@/lib/writePayload";

/** Ownership transfer is deliberately not an invite/role-change flow. */
const ASSIGNABLE = ["admin", "recruiter", "hiring_manager", "viewer"] as const satisfies readonly OrgRole[];

function revalidate() {
  revalidatePath("/employer/recruiters");
  revalidatePath("/employer");
}

export async function inviteMember(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const role = String(formData.get("role") ?? "") as (typeof ASSIGNABLE)[number];
  // Ownership transfer is deliberately not an invite flow.
  if (!email || !ASSIGNABLE.includes(role)) return;

  const supabase = await supabaseServer();
  const expires = new Date();
  expires.setDate(expires.getDate() + 14);

  await supabase.from("organization_invites").insert(
    payload<"organization_invites">({
      organization_id: ctx.orgId,
      email,
      role,
      invited_by: ctx.user.id,
      token: randomUUID(),
      expires_at: expires.toISOString(),
    }),
  );

  revalidate();
}

export async function revokeInvite(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  const supabase = await supabaseServer();
  await supabase.from("organization_invites").delete().eq("id", id).eq("organization_id", ctx.orgId);

  revalidate();
}

export async function setMemberRole(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const userId = String(formData.get("user_id") ?? "");
  const role = String(formData.get("role") ?? "") as (typeof ASSIGNABLE)[number];
  if (!userId || !ASSIGNABLE.includes(role)) return;

  const supabase = await supabaseServer();
  // The owner is the anchor of the organization — their role is not editable
  // here, and only an owner could have granted ownership anyway.
  const { data: target } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", ctx.orgId)
    .eq("user_id", userId)
    .maybeSingle<{ role: OrgRole }>();
  if (!target || target.role === "owner") return;

  await supabase.from("organization_members").update(payload<"organization_members">({ role })).eq("organization_id", ctx.orgId).eq("user_id", userId);

  revalidate();
}

export async function removeMember(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const userId = String(formData.get("user_id") ?? "");
  // Removing the owner would orphan the organization; removing yourself would
  // lock you out of the console you are standing in.
  if (!userId || userId === ctx.user.id) return;

  const supabase = await supabaseServer();
  const { data: target } = await supabase
    .from("organization_members")
    .select("role")
    .eq("organization_id", ctx.orgId)
    .eq("user_id", userId)
    .maybeSingle<{ role: OrgRole }>();
  if (!target || target.role === "owner") return;

  await supabase.from("organization_members").delete().eq("organization_id", ctx.orgId).eq("user_id", userId);

  revalidate();
}
