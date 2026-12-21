import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser, postJob } from "./helpers";

/**
 * App-review demo accounts (profiles.is_demo) are their own world: their jobs,
 * candidates and profiles are visible only to other demo accounts. Demo
 * accounts still see real content. Migration 20261201120000.
 */
const service = () => createClient(URL, SERVICE, wsOpts);
const anon = () => createClient(URL, ANON, wsOpts);

async function demo(role: "job_seeker" | "employer") {
  const u = await makeUser(role);
  const { error } = await service().from("profiles").update({ is_demo: true }).eq("id", u.id);
  if (error) throw error;
  return u;
}

describe("demo isolation", () => {
  it("hides a demo employer's job from real job seekers but not from demo ones", async () => {
    const demoEmployer = await demo("employer");
    const jobId = await postJob(demoEmployer);
    const realSeeker = await makeUser("job_seeker");
    const demoSeeker = await demo("job_seeker");

    const real = await realSeeker.client.from("jobs").select("id").eq("id", jobId);
    expect(real.error).toBeNull();
    expect(real.data).toEqual([]);

    const seen = await demoSeeker.client.from("jobs").select("id").eq("id", jobId);
    expect(seen.data).toEqual([{ id: jobId }]);
  });

  it("lets demo accounts see real jobs", async () => {
    const realEmployer = await makeUser("employer");
    const jobId = await postJob(realEmployer);
    const demoSeeker = await demo("job_seeker");
    const { data } = await demoSeeker.client.from("jobs").select("id").eq("id", jobId);
    expect(data).toEqual([{ id: jobId }]);
  });

  it("hides demo candidates from real employers", async () => {
    const demoSeeker = await demo("job_seeker");
    const realEmployer = await makeUser("employer");
    const demoEmployer = await demo("employer");

    const real = await realEmployer.client.from("job_seeker_profiles").select("profile_id").eq("profile_id", demoSeeker.id);
    expect(real.data).toEqual([]);
    const realProfile = await realEmployer.client.from("profiles").select("id").eq("id", demoSeeker.id);
    expect(realProfile.data).toEqual([]);

    const seen = await demoEmployer.client.from("job_seeker_profiles").select("profile_id").eq("profile_id", demoSeeker.id);
    expect(seen.data).toEqual([{ profile_id: demoSeeker.id }]);
  });

  it("keeps public_profile of a demo account from real and signed-out viewers", async () => {
    const demoSeeker = await demo("job_seeker");
    const realSeeker = await makeUser("job_seeker");
    expect((await realSeeker.client.rpc("public_profile", { p_user: demoSeeker.id })).data).toBeNull();
    expect((await anon().rpc("public_profile", { p_user: demoSeeker.id })).data).toBeNull();
    const self = await demoSeeker.client.rpc("public_profile", { p_user: demoSeeker.id });
    expect((self.data as { id: string } | null)?.id).toBe(demoSeeker.id);
  });

  it("keeps a demo employer off the public Companies list (its career page is a 404)", async () => {
    const demoEmployer = await demo("employer");
    const slug = `demo-co-${demoEmployer.id.slice(0, 8)}`;
    const { error } = await service()
      .from("employer_profiles")
      .update({ company_name: `Demo Co ${slug}`, career_page_enabled: true, career_page_slug: slug })
      .eq("profile_id", demoEmployer.id);
    if (error) throw error;
    const { data } = await anon().rpc("public_companies");
    expect((data as { career_page_slug: string | null }[]).map((c) => c.career_page_slug)).not.toContain(slug);
    expect((await anon().rpc("public_career_page", { p_slug: slug })).data).toBeNull();
  });

  it("keeps demo jobs off the public board", async () => {
    const demoEmployer = await demo("employer");
    const jobId = await postJob(demoEmployer);
    const { data, error } = await anon().rpc("public_job", { p_id: jobId });
    expect(error).toBeNull();
    expect(data).toBeNull();
  });

  it("does not let a user set is_demo on themselves", async () => {
    const u = await makeUser("job_seeker");
    await u.client.from("profiles").update({ is_demo: true }).eq("id", u.id);
    const { data } = await service().from("profiles").select("is_demo").eq("id", u.id).single();
    expect(data!.is_demo).toBe(false);
  });
});
