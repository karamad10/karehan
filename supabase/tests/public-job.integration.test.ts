import { createClient } from "@supabase/supabase-js";
import ws from "ws";
import { URL, ANON, SERVICE, makeUser, baseJob } from "./helpers";

const anon = () => createClient(URL, ANON, { realtime: { transport: ws as unknown as typeof WebSocket } });
const service = () => createClient(URL, SERVICE, { realtime: { transport: ws as unknown as typeof WebSocket } });

/**
 * A shared job link is read by someone who is not signed in. Every SELECT
 * policy on `jobs` is granted to `authenticated`, so the public page has to go
 * through this function or it sees nothing at all.
 */
it("serves one active job to a signed-out visitor", async () => {
  const e = await makeUser("employer");
  const { data: job } = await e.client.from("jobs").insert(baseJob(e.id, { title: "Public Role" })).select("id").single();

  const { data, error } = await anon().rpc("public_job", { p_id: job!.id });
  expect(error).toBeNull();
  expect((data as Record<string, unknown>)?.title).toBe("Public Role");
  // The employer's own id, moderation notes and test flags stay out of it.
  expect(Object.keys(data as object)).not.toContain("employer_id");
  expect(Object.keys(data as object)).not.toContain("moderation_reason");
});

it("hides a job that is not active, and one a moderator pulled", async () => {
  const e = await makeUser("employer");
  const { data: draft } = await e.client.from("jobs").insert(baseJob(e.id, { status: "draft" })).select("id").single();
  expect((await anon().rpc("public_job", { p_id: draft!.id })).data).toBeNull();

  const { data: live } = await e.client.from("jobs").insert(baseJob(e.id)).select("id").single();
  await service().from("jobs").update({ hidden_by_admin: true }).eq("id", live!.id);
  expect((await anon().rpc("public_job", { p_id: live!.id })).data).toBeNull();
});

// The reason this is an RPC and not an `anon` policy on the table.
it("does not open the jobs table to anonymous scraping", async () => {
  const e = await makeUser("employer");
  await e.client.from("jobs").insert(baseJob(e.id));
  const { data } = await anon().from("jobs").select("id").limit(1000);
  expect(data ?? []).toHaveLength(0);
});
