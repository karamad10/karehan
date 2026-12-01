import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser } from "./helpers";

/**
 * CV Match / Quick Hire storage (migration 20261202090000): the switches start
 * off, and a CV reading belongs to its seeker. Only the cv-match Edge Function
 * (service role) writes readings.
 */
const service = () => createClient(URL, SERVICE, wsOpts);

describe("CV Match and Quick Hire settings", () => {
  it("ship switched off, with the document's default weights", async () => {
    const { data } = await service()
      .from("app_settings")
      .select("key, value")
      .in("key", ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only", "match_weights"]);
    const map = Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    expect(map.cv_match_enabled).toBe(false);
    expect(map.quick_hire_enabled).toBe(false);
    expect(map.quick_hire_paid_only).toBe(false);
    expect(map.match_weights).toEqual({ skills: 40, qualifications: 20, location_visa: 15, salary: 15, activity: 10 });
  });

  it("can be read by any signed-in user but not changed by one", async () => {
    const u = await makeUser("job_seeker");
    const read = await u.client.from("app_settings").select("value").eq("key", "cv_match_enabled").single();
    expect(read.data?.value).toBe(false);
    await u.client.from("app_settings").update({ value: true }).eq("key", "cv_match_enabled");
    const after = await service().from("app_settings").select("value").eq("key", "cv_match_enabled").single();
    expect(after.data?.value).toBe(false);
  });
});

describe("cv_extractions", () => {
  it("are readable by their own seeker only", async () => {
    const owner = await makeUser("job_seeker");
    const other = await makeUser("job_seeker");
    const employer = await makeUser("employer");
    const { error } = await service()
      .from("cv_extractions")
      .insert({ profile_id: owner.id, file_path: `${owner.id}/cv.pdf`, extracted: { headline: "Designer" }, model: "test" });
    expect(error).toBeNull();

    expect((await owner.client.from("cv_extractions").select("profile_id")).data).toEqual([{ profile_id: owner.id }]);
    expect((await other.client.from("cv_extractions").select("profile_id").eq("profile_id", owner.id)).data).toEqual([]);
    expect((await employer.client.from("cv_extractions").select("profile_id").eq("profile_id", owner.id)).data).toEqual([]);
  });

  it("cannot be written by a user, even their own", async () => {
    const u = await makeUser("job_seeker");
    const { error } = await u.client
      .from("cv_extractions")
      .insert({ profile_id: u.id, file_path: `${u.id}/cv.pdf`, extracted: {}, model: "forged" });
    expect(error).not.toBeNull();
  });

  it("record the seeker's AI consent on their profile", async () => {
    const u = await makeUser("job_seeker");
    const { data } = await u.client.from("job_seeker_profiles").select("ai_cv_consent_at").eq("profile_id", u.id).single();
    expect(data).toEqual({ ai_cv_consent_at: null });
  });
});
