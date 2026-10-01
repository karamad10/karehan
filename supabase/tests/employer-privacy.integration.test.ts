import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, postJob } from "./helpers";

/**
 * Any signed-in user used to be able to read every employer's contact email,
 * phone, trade licence number and AI-matching intent (policy `using (true)` on
 * the whole table). Now the public company columns stay readable to everyone
 * signed in; the private ones only reach members of that company, through
 * `employer_private_profile()`.
 */
const service = () => createClient(URL, SERVICE, wsOpts);

async function company() {
  const e = await makeUser("employer");
  await service()
    .from("employer_profiles")
    .update({ company_name: "Private Co", contact_email: "hr@private.example", contact_phone: "+971500000009", trade_license_no: "TL-9" })
    .eq("profile_id", e.id);
  return e;
}

it("a job seeker cannot read another company's private columns", async () => {
  const e = await company();
  const s = await makeUser("job_seeker");
  for (const column of ["contact_email", "contact_phone", "contact_name", "trade_license_no", "intent_text", "intent_answers"]) {
    const { data, error } = await s.client.from("employer_profiles").select(column).eq("profile_id", e.id);
    expect(data).toBeNull();
    expect(error?.code).toBe("42501"); // permission denied for column
  }
  const { data: rpc } = await s.client.rpc("employer_private_profile", { p_org: e.id });
  expect(rpc).toBeNull();
});

it("public company columns stay readable, including through job joins", async () => {
  const e = await company();
  const s = await makeUser("job_seeker");
  const { data, error } = await s.client
    .from("employer_profiles")
    .select("company_name, logo_url, industry, description, is_featured_employer, account_kind, career_page_slug")
    .eq("profile_id", e.id)
    .single();
  expect(error).toBeNull();
  expect(data!.company_name).toBe("Private Co");

  const jobId = await postJob(e);
  const { data: job, error: joinError } = await s.client
    .from("jobs")
    .select("id, employer_profiles(company_name, logo_url, industry, description, is_featured_employer)")
    .eq("id", jobId)
    .single();
  expect(joinError).toBeNull();
  expect((job as unknown as { employer_profiles: { company_name: string } }).employer_profiles.company_name).toBe("Private Co");
});

it("the company's own members read and write their private columns", async () => {
  const e = await company();
  const { data: own } = await e.client.rpc("employer_private_profile", { p_org: e.id });
  expect(own).toMatchObject({ contact_email: "hr@private.example", contact_phone: "+971500000009", trade_license_no: "TL-9" });
  expect(Object.keys(own as object)).not.toContain("intent_embedding");

  const { error } = await e.client.from("employer_profiles").update({ contact_email: "new@private.example" }).eq("profile_id", e.id);
  expect(error).toBeNull();
  const { data: after } = await e.client.rpc("employer_private_profile", { p_org: e.id });
  expect((after as { contact_email: string }).contact_email).toBe("new@private.example");

  // An invited colleague is a member too (Basic has two seats; Free has one).
  const now = Date.now();
  await service().from("subscriptions").upsert({
    employer_id: e.id, plan: "basic", status: "active", billing_mode: "upfront",
    term_start: new Date(now - 30 * 864e5).toISOString(), term_end: new Date(now + 335 * 864e5).toISOString(),
  });
  const colleague = await makeUser("employer");
  const { error: joinError } = await service().from("organization_members").insert({ organization_id: e.id, user_id: colleague.id, role: "recruiter" });
  expect(joinError).toBeNull();
  const { data: theirs } = await colleague.client.rpc("employer_private_profile", { p_org: e.id });
  expect(theirs).toMatchObject({ contact_email: "new@private.example" });
});

it("another employer cannot read a competitor's private columns either", async () => {
  const e = await company();
  const rival = await makeUser("employer");
  const { data } = await rival.client.rpc("employer_private_profile", { p_org: e.id });
  expect(data).toBeNull();
  const { error } = await rival.client.from("employer_profiles").select("contact_email").eq("profile_id", e.id);
  expect(error?.code).toBe("42501");
});
