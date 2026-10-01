import { createClient } from "@supabase/supabase-js";
import { URL, ANON, SERVICE, wsOpts, makeUser } from "./helpers";

/**
 * The matching functions return people's names and start paid AI runs, so only
 * the edge functions (service role) may call them — not visitors, not users.
 */
const anon = () => createClient(URL, ANON, wsOpts);
const service = () => createClient(URL, SERVICE, wsOpts);

const calls = (id: string) =>
  [
    ["ai_match_candidates_for_employer", { p_employer: id, p_limit: 5 }],
    ["ai_match_jobs_for_seeker", { p_seeker: id, p_limit: 5 }],
    ["invoke_ai_weekly_match", {}],
  ] as const;

it("visitors and signed-in users cannot call the matching functions", async () => {
  const employer = await makeUser("employer");
  const seeker = await makeUser("job_seeker");
  for (const client of [anon(), seeker.client, employer.client]) {
    for (const [fn, args] of calls(employer.id)) {
      const { data, error } = await client.rpc(fn, args);
      expect(data).toBeNull();
      expect(error?.code).toBe("42501"); // permission denied for function
    }
  }
});

it("the edge functions (service role) still can", async () => {
  const employer = await makeUser("employer");
  const { error: a } = await service().rpc("ai_match_candidates_for_employer", { p_employer: employer.id, p_limit: 5 });
  const { error: b } = await service().rpc("ai_match_jobs_for_seeker", { p_seeker: employer.id, p_limit: 5 });
  expect(a).toBeNull();
  expect(b).toBeNull();
});
