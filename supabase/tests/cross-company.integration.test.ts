import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, baseJob, makeUser, postJob, rnd, wsOpts } from "./helpers";

// B10: one company, or one candidate, attacking another through the public API.
// Every test asserts what the attacker must NOT manage to do.
const service = createClient(URL, SERVICE, wsOpts);
type User = Awaited<ReturnType<typeof makeUser>>;
const made: string[] = [];
const user = async (role: "job_seeker" | "employer") => {
  const u = await makeUser(role);
  made.push(u.id);
  return u;
};
const premium = async (org: string) => {
  const { error } = await service.from("subscriptions").upsert(
    { employer_id: org, plan: "premium", status: "active", current_period_end: "2999-01-01" },
    { onConflict: "employer_id" },
  );
  if (error) throw error;
};
const member = async (org: string, id: string, role: string) => {
  const { error } = await service.from("organization_members").insert({ organization_id: org, user_id: id, role });
  if (error) throw error;
};
const roleOf = async (org: string, id: string) =>
  (await service.from("organization_members").select("role").eq("organization_id", org).eq("user_id", id).maybeSingle()).data?.role ?? null;

let attacker: User, victimCo: User, seeker: User;
let attackerJob: string, victimJob: string, victimApp: string, attackerApp: string;

async function apply(s: User, job: string) {
  const { error } = await s.client.from("applications").insert({ job_id: job, seeker_id: s.id });
  if (error) throw error;
  const { data } = await service.from("applications").select("id").eq("job_id", job).eq("seeker_id", s.id).single();
  return data!.id as string;
}

beforeAll(async () => {
  [attacker, victimCo, seeker] = [await user("employer"), await user("employer"), await user("job_seeker")];
  await premium(attacker.id);
  await premium(victimCo.id);
  attackerJob = await postJob(attacker);
  victimJob = await postJob(victimCo);
  victimApp = await apply(seeker, victimJob);
  const own = await user("job_seeker");
  attackerApp = await apply(own, attackerJob);
}, 60_000);

afterAll(async () => {
  for (const id of made) await service.auth.admin.deleteUser(id);
}, 60_000);

describe("team membership", () => {
  it("nobody can be added to a team without accepting an invitation", async () => {
    const stranger = await user("job_seeker");
    await attacker.client.from("organization_members").insert({ organization_id: attacker.id, user_id: stranger.id, role: "recruiter" });
    expect(await roleOf(attacker.id, stranger.id)).toBeNull();
    const { data } = await attacker.client.rpc("org_member_emails", { p_org: attacker.id });
    expect((data ?? []).map((r: { user_id: string }) => r.user_id)).not.toContain(stranger.id);
  });

  it("a membership row can't be moved to another person or company", async () => {
    const mate = await user("job_seeker");
    const stranger = await user("job_seeker");
    await member(attacker.id, mate.id, "recruiter");
    await attacker.client.from("organization_members").update({ user_id: stranger.id }).eq("organization_id", attacker.id).eq("user_id", mate.id);
    expect(await roleOf(attacker.id, stranger.id)).toBeNull();
    await service.from("organization_members").delete().eq("organization_id", attacker.id).eq("user_id", mate.id);
  });

  it("a team admin can't become owner, or touch the owner", async () => {
    const boss = await user("job_seeker");
    const second = await user("job_seeker");
    await member(victimCo.id, boss.id, "admin");
    await member(victimCo.id, second.id, "owner");
    await boss.client.from("organization_members").update({ role: "owner" }).eq("organization_id", victimCo.id).eq("user_id", boss.id);
    expect(await roleOf(victimCo.id, boss.id)).toBe("admin");
    await boss.client.from("organization_members").update({ role: "recruiter" }).eq("organization_id", victimCo.id).eq("user_id", second.id);
    expect(await roleOf(victimCo.id, second.id)).toBe("owner");
    await boss.client.from("organization_members").delete().eq("organization_id", victimCo.id).eq("user_id", second.id);
    expect(await roleOf(victimCo.id, second.id)).toBe("owner");
  });

  it("the normal team actions still work", async () => {
    const co = await user("employer");
    await premium(co.id);
    const mate = await user("job_seeker");
    await member(co.id, mate.id, "recruiter");
    await co.client.from("organization_members").update({ role: "admin" }).eq("organization_id", co.id).eq("user_id", mate.id);
    expect(await roleOf(co.id, mate.id)).toBe("admin");
    await co.client.from("organization_members").delete().eq("organization_id", co.id).eq("user_id", mate.id);
    expect(await roleOf(co.id, mate.id)).toBeNull();
  });
});

describe("records of another company", () => {
  it("an interview can't be pointed at another company's applicant", async () => {
    const { data, error } = await attacker.client.from("interviews")
      .insert({ application_id: attackerApp, employer_id: attacker.id, scheduled_at: "2999-01-01T10:00:00Z" }).select("id").single();
    expect(error).toBeNull();
    await attacker.client.from("interviews").update({ application_id: victimApp, employer_id: victimCo.id }).eq("id", data!.id);
    const { data: row } = await service.from("interviews").select("application_id, employer_id").eq("id", data!.id).single();
    expect(row).toEqual({ application_id: attackerApp, employer_id: attacker.id });
  });

  it("an assessment can't be sent to someone who didn't apply to you", async () => {
    await attacker.client.from("assessments").insert({ organization_id: attacker.id, seeker_id: seeker.id });
    await attacker.client.from("assessments").insert({ organization_id: attacker.id, seeker_id: seeker.id, application_id: victimApp });
    const { data } = await service.from("assessments").select("id").eq("organization_id", attacker.id).eq("seeker_id", seeker.id);
    expect(data).toEqual([]);
  });

  it("an assessment can still be sent to your own applicant", async () => {
    const { data: a } = await service.from("applications").select("seeker_id").eq("id", attackerApp).single();
    const { error } = await attacker.client.from("assessments").insert({ organization_id: attacker.id, seeker_id: a!.seeker_id, application_id: attackerApp });
    expect(error).toBeNull();
  });

  it("notes, status and contact details of another company's applicant stay closed", async () => {
    await attacker.client.from("application_notes").insert({ application_id: victimApp, employer_id: attacker.id, body: "x" });
    await attacker.client.from("applications").update({ status: "rejected" }).eq("id", victimApp);
    expect((await service.from("application_notes").select("application_id").eq("application_id", victimApp)).data).toEqual([]);
    expect((await service.from("applications").select("status").eq("id", victimApp).single()).data!.status).toBe("submitted");
    expect((await attacker.client.rpc("applicant_contacts", { p_seekers: [seeker.id] })).data).toEqual([]);
    expect((await attacker.client.rpc("employer_private_profile", { p_org: victimCo.id })).data).toBeNull();
  });

  it("a job can't be moved to, or posted for, another company", async () => {
    await attacker.client.from("jobs").update({ employer_id: victimCo.id }).eq("id", attackerJob);
    await attacker.client.from("jobs").insert(baseJob(victimCo.id, { title: "Planted" }));
    expect((await service.from("jobs").select("id").eq("employer_id", victimCo.id)).data).toEqual([{ id: victimJob }]);
  });
});

describe("values people must not set for themselves", () => {
  it("an application always starts as submitted", async () => {
    const s = await user("job_seeker");
    await s.client.from("applications").insert({ job_id: victimJob, seeker_id: s.id, status: "hired", ai_acknowledged_at: "2020-01-01", created_at: "2020-01-01" });
    const { data } = await service.from("applications").select("status, ai_acknowledged_at, created_at").eq("seeker_id", s.id).maybeSingle();
    expect(data?.status ?? "submitted").toBe("submitted");
    expect((data?.created_at ?? "2999") > "2021").toBe(true);
  });

  it("nobody can apply to a job that isn't open", async () => {
    const s = await user("job_seeker");
    const { data: closed } = await service.from("jobs").insert(baseJob(victimCo.id, { status: "closed" })).select("id").single();
    await s.client.from("applications").insert({ job_id: closed!.id, seeker_id: s.id });
    const { data } = await service.from("applications").select("id").eq("job_id", closed!.id);
    await service.from("jobs").delete().eq("id", closed!.id);
    expect(data).toEqual([]);
  });

  it("the profile email always matches the sign-in email", async () => {
    const s = await user("job_seeker");
    const { data: before } = await service.from("profiles").select("email, is_test_data").eq("id", s.id).single();
    await s.client.from("profiles").update({ email: "victim@example.com" }).eq("id", s.id);
    await s.client.from("profiles").update({ is_test_data: true }).eq("id", s.id);
    const { data: after } = await service.from("profiles").select("email, is_test_data").eq("id", s.id).single();
    expect(after).toEqual(before);
  });

  it("the profile email follows a real change of sign-in email", async () => {
    const s = await user("job_seeker");
    const email = `${rnd()}@example.com`;
    const { error } = await service.auth.admin.updateUserById(s.id, { email, email_confirm: true });
    expect(error).toBeNull();
    expect((await service.from("profiles").select("email").eq("id", s.id).single()).data!.email).toBe(email);
  });

  it("the once-a-day matching limit can't be reset", async () => {
    const s = await user("job_seeker");
    await service.from("job_seeker_profiles").update({ last_manual_match_at: "2026-01-01T00:00:00Z" }).eq("profile_id", s.id);
    await s.client.from("job_seeker_profiles").update({ last_manual_match_at: null }).eq("profile_id", s.id);
    const { data } = await service.from("job_seeker_profiles").select("last_manual_match_at").eq("profile_id", s.id).single();
    expect(data!.last_manual_match_at).not.toBeNull();
  });

  it("a job can't be marked as test data or given another posting date by its owner", async () => {
    await attacker.client.from("jobs").update({ is_test_data: true }).eq("id", attackerJob);
    await attacker.client.from("jobs").update({ created_at: "2999-01-01" }).eq("id", attackerJob);
    const { data } = await service.from("jobs").select("is_test_data, created_at").eq("id", attackerJob).single();
    expect(data!.is_test_data).toBe(false);
    expect(data!.created_at < "2900").toBe(true);
  });

  it("a hidden post stays hidden and an author's name can't be faked", async () => {
    const { data: post, error } = await attacker.client.from("posts")
      .insert({ author_id: attacker.id, body: `hello ${rnd()}`, author_role: "admin", author_name: "TalentSouq" }).select("id").single();
    if (!error) {
      const { data: row } = await service.from("posts").select("author_name, author_role").eq("id", post!.id).single();
      expect(row!.author_name).not.toBe("TalentSouq");
      expect(row!.author_role).toBe("employer");
      await service.from("posts").update({ hidden_by_admin: true }).eq("id", post!.id);
      await attacker.client.from("posts").update({ hidden_by_admin: false }).eq("id", post!.id);
      const { data: later } = await service.from("posts").select("hidden_by_admin").eq("id", post!.id).single();
      expect(later!.hidden_by_admin).toBe(true);
    }
  });

  it("a candidate's CV can only be a file in their own folder", async () => {
    const s = await user("job_seeker");
    await s.client.from("job_seeker_profiles").update({ cv_url: `${seeker.id}/cv.pdf` }).eq("profile_id", s.id);
    const { data } = await service.from("job_seeker_profiles").select("cv_url").eq("profile_id", s.id).single();
    expect(data!.cv_url ?? "").not.toContain(seeker.id);
  });
});

describe("a suspended account", () => {
  it("can't post, message, apply or browse candidates with the session it still has", async () => {
    const co = await user("employer");
    const s = await user("job_seeker");
    await service.from("profiles").update({ status: "suspended" }).in("id", [co.id, s.id]);
    await co.client.from("jobs").insert(baseJob(co.id));
    await co.client.from("posts").insert({ author_id: co.id, author_role: "employer", body: `hi ${rnd()}` });
    await co.client.rpc("get_or_create_direct_message_thread", { p_user_id: seeker.id });
    await s.client.from("applications").insert({ job_id: victimJob, seeker_id: s.id });
    const seen = await co.client.from("job_seeker_profiles").select("profile_id").limit(5);
    const count = async (t: string, col: string, id: string) => (await service.from(t).select("*", { count: "exact", head: true }).eq(col, id)).count;
    expect({
      jobs: await count("jobs", "employer_id", co.id),
      posts: await count("posts", "author_id", co.id),
      applications: await count("applications", "seeker_id", s.id),
      threads: (await service.from("message_threads").select("id").or(`participant_a_id.eq.${co.id},participant_b_id.eq.${co.id}`)).data!.length,
      candidates: seen.data?.length ?? 0,
    }).toEqual({ jobs: 0, posts: 0, applications: 0, threads: 0, candidates: 0 });
  });

  it("can still see that it is suspended, and delete itself", async () => {
    const s = await user("job_seeker");
    await service.from("profiles").update({ status: "suspended" }).eq("id", s.id);
    const { data } = await s.client.from("profiles").select("status").eq("id", s.id).single();
    expect(data!.status).toBe("suspended");
    expect((await s.client.from("saved_searches").select("id")).error?.message).toBe("account_suspended");
    expect((await s.client.storage.from("cvs").upload(`${s.id}/cv.pdf`, new Blob(["%PDF-1.4"]), { contentType: "application/pdf" })).error).not.toBeNull();
    expect((await s.client.rpc("delete_own_account")).error).toBeNull();
    expect((await service.from("profiles").select("id").eq("id", s.id)).data).toEqual([]);
  });

  it("works again as soon as it is reactivated", async () => {
    const s = await user("job_seeker");
    await service.from("profiles").update({ status: "suspended" }).eq("id", s.id);
    await service.from("profiles").update({ status: "active" }).eq("id", s.id);
    expect((await s.client.from("saved_searches").select("id")).error).toBeNull();
  });
});
