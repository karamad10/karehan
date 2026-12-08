// Safety for user-generated content (App Store guideline 1.2): reporting,
// blocking, the objectionable-content filter and admin hiding of posts.
import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, makeUser, postJob, wsOpts } from "./helpers";

const admin = createClient(URL, SERVICE, wsOpts);

type U = Awaited<ReturnType<typeof makeUser>>;

async function post(u: U, body = "Hiring a junior accountant in Dubai") {
  const { data, error } = await u.client.from("posts").insert({ author_id: u.id, body }).select("id").single();
  if (error) throw error;
  return data.id as string;
}

async function thread(a: U, b: U) {
  return a.client.from("message_threads").insert({ participant_a_id: a.id, participant_b_id: b.id }).select("id").single();
}

async function feedIds(u: U) {
  const { data } = await u.client.from("posts").select("id");
  return (data ?? []).map((r) => r.id as string);
}

describe("objectionable-content filter", () => {
  it("refuses slurs in posts and messages; ordinary text goes through", async () => {
    const a = await makeUser("job_seeker");
    const b = await makeUser("employer");

    const bad = await a.client.from("posts").insert({ author_id: a.id, body: "you are a fucking idiot" });
    expect(bad.error?.message).toContain("objectionable_content");
    expect(await post(a, "Analyst roles in Scunthorpe and Essex")).toBeTruthy();

    const t = await thread(a, b);
    expect(t.error).toBeNull();
    const msgBad = await a.client.from("messages").insert({ thread_id: t.data!.id, sender_id: a.id, body: "يا شرموطة" });
    expect(msgBad.error?.message).toContain("objectionable_content");
    const ok = await a.client.from("messages").insert({ thread_id: t.data!.id, sender_id: a.id, body: "Thanks, see you Monday" });
    expect(ok.error).toBeNull();
  });
});

describe("blocking", () => {
  it("hides the other person's posts and conversation both ways, and stops new messages", async () => {
    const a = await makeUser("job_seeker");
    const b = await makeUser("employer");
    const bPost = await post(b);
    const aPost = await post(a);
    const t = await thread(a, b);
    expect(t.error).toBeNull();

    expect(await feedIds(a)).toContain(bPost);
    expect((await a.client.from("user_blocks").insert({ blocker_id: a.id, blocked_id: b.id })).error).toBeNull();

    expect(await feedIds(a)).not.toContain(bPost);
    expect(await feedIds(b)).not.toContain(aPost);
    expect(await feedIds(b)).toContain(bPost); // your own posts stay

    const threadsA = await a.client.from("message_threads").select("id").eq("id", t.data!.id);
    expect(threadsA.data ?? []).toEqual([]);
    const send = await b.client.from("messages").insert({ thread_id: t.data!.id, sender_id: b.id, body: "hello?" });
    expect(send.error).not.toBeNull();
    const fresh = await b.client.from("message_threads").insert({ participant_a_id: b.id, participant_b_id: a.id });
    expect(fresh.error).not.toBeNull();

    // b can't see or undo a's block; a can.
    expect((await b.client.from("user_blocks").select("*")).data ?? []).toEqual([]);
    await b.client.from("user_blocks").delete().eq("blocker_id", a.id);
    expect((await a.client.from("user_blocks").select("blocked_id")).data).toEqual([{ blocked_id: b.id }]);
    // The Blocked users list names them, even though a's profile access wouldn't.
    const list = await a.client.rpc("my_blocked_users");
    expect(list.error).toBeNull();
    expect(list.data!.map((r: { id: string }) => r.id)).toEqual([b.id]);
    expect((await b.client.rpc("my_blocked_users")).data).toEqual([]);
    expect((await a.client.from("user_blocks").delete().eq("blocked_id", b.id)).error).toBeNull();
    expect(await feedIds(a)).toContain(bPost);
  });

  it("nobody can block on someone else's behalf", async () => {
    const a = await makeUser("job_seeker");
    const b = await makeUser("job_seeker");
    const c = await makeUser("job_seeker");
    expect((await a.client.from("user_blocks").insert({ blocker_id: b.id, blocked_id: c.id })).error).not.toBeNull();
  });
});

describe("reporting", () => {
  it("records a report with the responsible user; reporters only see their own", async () => {
    const author = await makeUser("employer");
    const r1 = await makeUser("job_seeker");
    const r2 = await makeUser("job_seeker");
    const p = await post(author);

    const res = await r1.client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "spam", p_details: "Asks for a fee" });
    expect(res.error).toBeNull();
    const row = await admin.from("content_reports").select("target_user_id, reason, status, details").eq("id", res.data).single();
    expect(row.data).toEqual({ target_user_id: author.id, reason: "spam", status: "open", details: "Asks for a fee" });

    // Again: updates, doesn't duplicate.
    expect((await r1.client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "scam" })).error).toBeNull();
    const all = await admin.from("content_reports").select("id").eq("target_id", p);
    expect(all.data).toHaveLength(1);

    expect((await r2.client.from("content_reports").select("id")).data ?? []).toEqual([]);
    expect((await r2.client.from("content_reports").insert({ reporter_id: r2.id, target_type: "post", target_id: p, reason: "spam" })).error).not.toBeNull();
    expect((await author.client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "spam" })).error).not.toBeNull();
    expect((await r1.client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "nonsense" })).error).not.toBeNull();
  });

  it("reports profiles, jobs, threads and messages; not other people's conversations", async () => {
    const emp = await makeUser("employer");
    const s = await makeUser("job_seeker");
    const outsider = await makeUser("job_seeker");
    const job = await postJob(emp);
    const t = await thread(s, emp);
    const m = await emp.client.from("messages").insert({ thread_id: t.data!.id, sender_id: emp.id, body: "Send me your bank details" }).select("id").single();

    for (const [type, id] of [["profile", emp.id], ["job", job], ["thread", t.data!.id], ["message", m.data!.id]] as const) {
      const r = await s.client.rpc("report_content", { p_target_type: type, p_target_id: id, p_reason: "scam" });
      expect(r.error).toBeNull();
      const row = await admin.from("content_reports").select("target_user_id").eq("id", r.data).single();
      expect(row.data!.target_user_id).toBe(emp.id);
    }
    expect((await outsider.client.rpc("report_content", { p_target_type: "message", p_target_id: m.data!.id, p_reason: "scam" })).error).not.toBeNull();
    expect((await outsider.client.rpc("report_content", { p_target_type: "thread", p_target_id: t.data!.id, p_reason: "scam" })).error).not.toBeNull();
  });

  it("three different reporters hide a post at once; the author still sees it; only the admin can unhide", async () => {
    const author = await makeUser("job_seeker");
    const viewers = await Promise.all([makeUser("job_seeker"), makeUser("job_seeker"), makeUser("employer")]);
    const p = await post(author);

    await viewers[0].client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "harassment" });
    await viewers[1].client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "harassment" });
    expect(await feedIds(viewers[2])).toContain(p);
    await viewers[2].client.rpc("report_content", { p_target_type: "post", p_target_id: p, p_reason: "hate" });

    expect(await feedIds(viewers[0])).not.toContain(p);
    expect(await feedIds(author)).toContain(p);

    await author.client.from("posts").update({ hidden_by_admin: false, body: "Edited" }).eq("id", p);
    expect((await admin.from("posts").select("hidden_by_admin").eq("id", p).single()).data!.hidden_by_admin).toBe(true);

    await admin.from("posts").update({ hidden_by_admin: false }).eq("id", p);
    expect(await feedIds(viewers[0])).toContain(p);
  });
});
