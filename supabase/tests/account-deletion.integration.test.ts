import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, makeUser, postJob, rnd, wsOpts } from "./helpers";

// B10 / K123: after someone deletes their account, nothing they wrote about
// themselves may stay readable to the companies they dealt with.
const service = createClient(URL, SERVICE, wsOpts);

it("a deleted candidate leaves no name, message or application behind", async () => {
  const name = `Leaver ${rnd()}`;
  const co = await makeUser("employer");
  const s = await makeUser("job_seeker");
  await service.from("profiles").update({ full_name: name }).eq("id", s.id);
  const job = await postJob(co);
  expect((await s.client.from("applications").insert({ job_id: job, seeker_id: s.id, cover_letter: name })).error).toBeNull();
  const { data: thread } = await s.client.rpc("get_or_create_direct_message_thread", { p_user_id: co.id });
  await s.client.from("messages").insert({ thread_id: thread, sender_id: s.id, body: `Hello from ${name}` });

  const about = async () => (await service.from("notifications").select("title, body").eq("user_id", co.id)).data!.filter((n) => `${n.title} ${n.body}`.includes(name));
  expect((await about()).length).toBeGreaterThan(0);

  expect((await s.client.rpc("delete_own_account")).error).toBeNull();
  expect(await about()).toEqual([]);
  expect((await co.client.from("applications").select("id").eq("job_id", job)).data).toEqual([]);
  expect((await co.client.from("messages").select("id").eq("thread_id", thread)).data).toEqual([]);
  expect((await service.from("profiles").select("id").eq("id", s.id)).data).toEqual([]);
  // The session it still holds is worth nothing.
  expect((await s.client.from("jobs").insert({ employer_id: s.id, title: "x" })).error).not.toBeNull();
  await service.auth.admin.deleteUser(co.id);
});

it("only the server may list or remove the files of deleted accounts", async () => {
  const u = await makeUser("job_seeker");
  expect((await u.client.rpc("files_to_purge")).error).not.toBeNull();
  expect((await u.client.rpc("invoke_purge_files")).error).not.toBeNull();
  await service.auth.admin.deleteUser(u.id);
});
