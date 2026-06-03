import { createClient } from "@supabase/supabase-js";
import ws from "ws";

const URL = process.env.SUPABASE_URL ?? "http://127.0.0.1:54321";
const ANON = process.env.SUPABASE_ANON_KEY!;

const rnd = () => Math.random().toString(36).slice(2);

async function makeUser(role: "job_seeker" | "employer") {
  const client = createClient(URL, ANON, {
    realtime: { transport: ws as unknown as typeof WebSocket },
  });
  const email = `${rnd()}@example.com`;
  const { error } = await client.auth.signUp({
    email,
    password: "Sup3rSecret",
    options: { data: { role } },
  });
  if (error) throw error;
  await client.auth.signInWithPassword({ email, password: "Sup3rSecret" });
  const { data } = await client.auth.getUser();
  return { client, id: data.user!.id };
}

async function postJob(emp: Awaited<ReturnType<typeof makeUser>>) {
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

it("seeker applies once; employer A reads it + applicant profile; employer B cannot", async () => {
  const a = await makeUser("employer");
  const b = await makeUser("employer");
  const s = await makeUser("job_seeker");
  const jobId = await postJob(a);

  // Seeker applies successfully
  const { error: e1 } = await s.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: s.id });
  expect(e1).toBeNull();

  // Duplicate insert must fail (unique constraint)
  const { error: e2 } = await s.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: s.id });
  expect(e2).not.toBeNull();

  // Employer A can see the application
  const { data: aSees } = await a.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId);
  expect(aSees!.length).toBe(1);

  // Employer A can read the seeker's job_seeker_profile (applicant_access policy)
  const { data: aReadsProfile } = await a.client
    .from("job_seeker_profiles")
    .select("profile_id")
    .eq("profile_id", s.id);
  expect(aReadsProfile!.length).toBe(1);

  // Employer B cannot see the application (different employer's job)
  const { data: bSees } = await b.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId);
  expect(bSees ?? []).toEqual([]);

  // Employer B cannot read the seeker's profile (no shared application)
  const { data: bReadsProfile } = await b.client
    .from("job_seeker_profiles")
    .select("profile_id")
    .eq("profile_id", s.id);
  expect(bReadsProfile ?? []).toEqual([]);
});

it("employer updates status; cover_letter is guarded; seeker withdraws only while submitted", async () => {
  const a = await makeUser("employer");
  const s = await makeUser("job_seeker");
  const jobId = await postJob(a);

  // Seeker applies with a cover letter
  await s.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: s.id, cover_letter: "hi" });

  // Employer fetches the application
  const { data: app } = await a.client
    .from("applications")
    .select("id")
    .eq("job_id", jobId)
    .single();

  // Employer updates status and attempts to tamper with cover_letter
  await a.client
    .from("applications")
    .update({ status: "shortlisted", cover_letter: "tampered" })
    .eq("id", app!.id);

  // Verify: status changed, but cover_letter preserved by trigger guard
  const { data: after } = await a.client
    .from("applications")
    .select("status, cover_letter")
    .eq("id", app!.id)
    .single();
  expect(after!.status).toBe("shortlisted");
  expect(after!.cover_letter).toBe("hi"); // guard preserved it

  // Seeker cannot withdraw once status is no longer 'submitted'
  const { data: del } = await s.client
    .from("applications")
    .delete()
    .eq("id", app!.id)
    .select("id");
  expect(del ?? []).toEqual([]); // can't withdraw once not submitted
});

it("employer inbox embedded select resolves applicant name + headline", async () => {
  const a = await makeUser("employer"); const s = await makeUser("job_seeker");
  const jobId = await postJob(a);
  await s.client.from("job_seeker_profiles").update({ headline: "Frontend Dev" }).eq("profile_id", s.id);
  await s.client.from("profiles").update({ full_name: "Sarah Ahmed" }).eq("id", s.id);
  await s.client.from("applications").insert({ job_id: jobId, seeker_id: s.id });
  const { data, error } = await a.client.from("applications")
    .select("id, status, seeker_id, job_seeker_profiles(headline, profiles(full_name, avatar_url))")
    .eq("job_id", jobId);
  expect(error).toBeNull();
  expect(data!.length).toBe(1);
  const row: any = data![0];
  expect(row.job_seeker_profiles?.profiles?.full_name).toBe("Sarah Ahmed");
  expect(row.job_seeker_profiles?.headline).toBe("Frontend Dev");
});
