"use server";
import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabaseServer";
import { supabaseAdmin } from "@/lib/supabaseAdmin";

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=invalid");
  const { data: { user } } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user!.id)
    .single<{ role: string }>();

  // Platform staff keep the command panel, unchanged.
  if (profile?.role === "admin") redirect("/");

  // Anyone belonging to an organization gets the employer console, scoped to
  // that organization. Membership rather than `profiles.role` is the authority
  // here: an invited recruiter or hiring manager may not carry the `employer`
  // role, but their `organization_members` row is what actually grants access.
  const { data: membership } = await supabase
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", user!.id)
    .maybeSingle<{ organization_id: string }>();
  if (membership) redirect("/employer");

  // An employer account with no organization (created outside the normal
  // onboarding path) is provisioned one here, in an action — never during a
  // page render. Service-role because the RLS insert policies are written for
  // members of an organization that does not exist yet.
  //
  // `organizations.id` is a foreign key to `employer_profiles.profile_id`, so
  // an organization's id is its owner's profile id — not a fresh uuid.
  if (profile?.role === "employer") {
    const db = supabaseAdmin();
    const { data: org } = await db.from("organizations").insert({ id: user!.id }).select("id").single<{ id: string }>();
    if (org) {
      await db.from("organization_members").insert({ organization_id: org.id, user_id: user!.id, role: "owner" });
      redirect("/employer");
    }
  }

  await supabase.auth.signOut();
  redirect("/login?error=forbidden");
}

export async function signOutAction() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
  redirect("/login");
}
