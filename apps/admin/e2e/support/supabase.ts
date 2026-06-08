import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import fs from "node:fs";
import path from "node:path";

type EnvMap = Record<string, string | undefined>;

function parseDotEnv(filePath: string): EnvMap {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs.readFileSync(filePath, "utf8")
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith("#") && line.includes("="))
      .map((line) => {
        const i = line.indexOf("=");
        return [line.slice(0, i), line.slice(i + 1).replace(/^['"]|['"]$/g, "")];
      }),
  );
}

export function adminE2EEnv() {
  const fromFile = parseDotEnv(path.resolve(".env.local"));
  const env = {
    url: process.env.ADMIN_E2E_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL ?? fromFile.NEXT_PUBLIC_SUPABASE_URL,
    serviceRoleKey: process.env.ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? fromFile.SUPABASE_SERVICE_ROLE_KEY,
  };
  return { ...env, available: Boolean(env.url && env.serviceRoleKey) };
}

export function supabaseAdminForE2E(): SupabaseClient {
  const env = adminE2EEnv();
  if (!env.url || !env.serviceRoleKey) {
    throw new Error("Set ADMIN_E2E_SUPABASE_URL and ADMIN_E2E_SUPABASE_SERVICE_ROLE_KEY, or provide NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  }

  return createClient(env.url, env.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function normalized(value: string) {
  return value.trim().toLowerCase();
}

export async function createAuthUser(db: SupabaseClient, input: { email: string; password: string; role: "job_seeker" | "employer"; fullName: string }) {
  const { data, error } = await db.auth.admin.createUser({
    email: input.email,
    password: input.password,
    email_confirm: true,
    user_metadata: { role: input.role, full_name: input.fullName },
  });
  if (error) throw error;
  if (!data.user) throw new Error(`Supabase did not return a user for ${input.email}`);

  const { error: profileError } = await db.from("profiles").upsert({
    id: data.user.id,
    email: input.email,
    role: input.role,
    full_name: input.fullName,
    status: "active",
    onboarding_completed: true,
  });
  if (profileError) throw profileError;

  if (input.role === "employer") {
    const { error: employerError } = await db.from("employer_profiles").upsert({
      profile_id: data.user.id,
      company_name: `${input.fullName} Co`,
      contact_email: input.email,
      contact_name: input.fullName,
      hq_location: "Riyadh",
      industry: "Technology",
    });
    if (employerError) throw employerError;
  } else {
    const { error: seekerError } = await db.from("job_seeker_profiles").upsert({
      profile_id: data.user.id,
      location: "Riyadh",
      headline: "QA candidate",
      completeness_pct: 80,
    });
    if (seekerError) throw seekerError;
  }

  return data.user;
}

export async function deleteAuthUser(db: SupabaseClient, userId?: string) {
  if (!userId) return;
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error && !error.message.toLowerCase().includes("not found")) throw error;
}
