"use server";
import { revalidatePath } from "next/cache";
import { requireEmployer, requirePermission } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { payload } from "@/lib/writePayload";

function revalidate() {
  revalidatePath("/employer/companies");
  revalidatePath("/employer");
}

/** Empty string from a form field means "cleared", not "unchanged". */
function optional(formData: FormData, key: string) {
  const raw = String(formData.get(key) ?? "").trim();
  return raw.length ? raw : null;
}

export async function updateOwnCompany(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "branding.manage");
  if (!ctx.employerProfileId) return;

  const companyName = String(formData.get("company_name") ?? "").trim();
  if (!companyName) return;

  const supabase = await supabaseServer();
  await supabase
    .from("employer_profiles")
    .update(
      payload<"employer_profiles">({
        company_name: companyName,
        industry: optional(formData, "industry"),
        website: optional(formData, "website"),
        hq_location: optional(formData, "hq_location"),
        size: optional(formData, "size"),
        description: optional(formData, "description"),
        contact_name: optional(formData, "contact_name"),
        contact_email: optional(formData, "contact_email"),
        contact_phone: optional(formData, "contact_phone"),
      }),
    )
    .eq("profile_id", ctx.employerProfileId);

  revalidate();
}

export async function createClientCompany(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const name = String(formData.get("name") ?? "").trim();
  if (!name) return;

  const supabase = await supabaseServer();
  await supabase.from("client_companies").insert(
    payload<"client_companies">({
      organization_id: ctx.orgId,
      name,
      industry: optional(formData, "industry"),
      website: optional(formData, "website"),
      contact_name: optional(formData, "contact_name"),
      contact_email: optional(formData, "contact_email"),
      contact_phone: optional(formData, "contact_phone"),
      notes: optional(formData, "notes"),
      created_by: ctx.user.id,
    }),
  );

  revalidate();
}

export async function setClientCompanyStatus(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || (status !== "active" && status !== "archived")) return;

  const supabase = await supabaseServer();
  await supabase
    .from("client_companies")
    .update(payload<"client_companies">({ status }))
    .eq("id", id)
    .eq("organization_id", ctx.orgId);

  revalidate();
}

export async function deleteClientCompany(formData: FormData) {
  const ctx = await requireEmployer();
  requirePermission(ctx, "org.manage_members");

  const id = String(formData.get("id") ?? "");
  if (!id) return;

  // Jobs recruited for this client keep existing; the FK nulls their reference.
  const supabase = await supabaseServer();
  await supabase.from("client_companies").delete().eq("id", id).eq("organization_id", ctx.orgId);

  revalidate();
}
