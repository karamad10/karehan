import { createClient } from "@supabase/supabase-js";
import ws from "ws";

export const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
export const ANON = process.env.SUPABASE_ANON_KEY!;
export const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
export const rnd = () => Math.random().toString(36).slice(2);
export const wsOpts = { realtime: { transport: ws as unknown as typeof WebSocket } };

export async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON, wsOpts);
  const admin = createClient(URL, SERVICE, wsOpts);
  const email = `${rnd()}@example.com`;
  const { error: createError } = await admin.auth.admin.createUser({
    email,
    password: "Sup3rSecret",
    email_confirm: true,
    user_metadata: { role },
  });
  if (createError) throw createError;
  const { error: signInError } = await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  if (signInError) throw signInError;
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

export const baseJob = (employer_id: string, over: Record<string, unknown> = {}) => ({
  employer_id, title: "Dev", employment_type: "full_time", location_mode: "remote",
  description: "x", application_deadline: "2999-01-01", status: "active", ...over,
});

export async function postJob(emp: Awaited<ReturnType<typeof makeUser>>) {
  const { data, error } = await emp.client
    .from("jobs")
    .insert({
      employer_id: emp.id,
      title: "Dev",
      employment_type: "full_time",
      location_mode: "remote",
      description: "x",
      application_deadline: "2999-01-01",
      status: "active",
    })
    .select("id")
    .single();
  if (error) throw error;
  return data!.id as string;
}
