import { createClient } from "@supabase/supabase-js";
import { ANON, SERVICE, URL, makeUser, rnd, wsOpts } from "./helpers";

/** B6: the shared call counter behind every Edge Function rate limit. */
const service = createClient(URL, SERVICE, wsOpts);
const hit = (client: typeof service, bucket: string, key: string, limit: number) =>
  client.rpc("rate_limit_hit", { p_bucket: bucket, p_key: key, p_limit: limit, p_window_seconds: 3600 });

describe("rate_limit_hit", () => {
  test("allows calls up to the limit, then refuses", async () => {
    const key = rnd();
    const results: boolean[] = [];
    for (let i = 0; i < 4; i++) results.push((await hit(service, "test", key, 3)).data as boolean);
    expect(results).toEqual([true, true, true, false]);
  });

  test("counts each caller and each bucket separately", async () => {
    const a = rnd();
    const b = rnd();
    await hit(service, "test", a, 1);
    expect((await hit(service, "test", a, 1)).data).toBe(false);
    expect((await hit(service, "test", b, 1)).data).toBe(true);
    expect((await hit(service, "other", a, 1)).data).toBe(true);
  });

  test("parallel calls can't slip past the limit", async () => {
    const key = rnd();
    const all = await Promise.all(Array.from({ length: 20 }, () => hit(service, "test", key, 5)));
    expect(all.filter((r) => r.data === true)).toHaveLength(5);
  });

  test("app users and the public can't call it (or reset someone's counter)", async () => {
    const anon = createClient(URL, ANON, wsOpts);
    expect((await hit(anon, "test", rnd(), 99)).error).not.toBeNull();
    const u = await makeUser("job_seeker");
    try {
      expect((await hit(u.client, "test", rnd(), 99)).error).not.toBeNull();
    } finally {
      await service.auth.admin.deleteUser(u.id);
    }
  });
});
