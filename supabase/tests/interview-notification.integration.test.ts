import { createClient } from "@supabase/supabase-js";
import { URL, SERVICE, wsOpts, makeUser, postJob } from "./helpers";

/**
 * Report RPT-2026-014 §7: the interview notification said "UTC 19:00", and a
 * candidate in Damascus or Dubai could easily read the wrong hour. The trigger
 * now formats the time in the seeker's own zone (`profiles.timezone`, written by
 * the app on every session) and ships the exact instant in `data` so the app can
 * re-render it in device-local time.
 */
const service = () => createClient(URL, SERVICE, wsOpts);

async function scheduleFor(tz: string | null) {
  const e = await makeUser("employer");
  const s = await makeUser("job_seeker");
  const { error: tzError } = await service().from("profiles").update({ timezone: tz }).eq("id", s.id);
  if (tzError) throw tzError;
  const jobId = await postJob(e);
  const { data: app, error: appError } = await s.client
    .from("applications")
    .insert({ job_id: jobId, seeker_id: s.id })
    .select("id")
    .single();
  if (appError) throw appError;
  const { error: ivError } = await e.client
    .from("interviews")
    .insert({ application_id: app!.id, employer_id: e.id, scheduled_at: "2026-12-01T16:00:00Z" });
  if (ivError) throw ivError;
  const { data, error } = await s.client
    .from("notifications")
    .select("body, data")
    .eq("type", "interview_scheduled")
    .single();
  if (error) throw error;
  return data!;
}

it("formats the time in the seeker's zone and ships the instant", async () => {
  const n = await scheduleFor("Asia/Damascus");
  expect(n.body).toContain("19:00"); // UTC+3
  expect(n.body).toContain("Asia/Damascus");
  expect(n.body).not.toContain("UTC");
  const data = n.data as { scheduledAt: string; timezone: string; interviewId: string; applicationId: string };
  expect(new Date(data.scheduledAt).toISOString()).toBe("2026-12-01T16:00:00.000Z");
  expect(data.timezone).toBe("Asia/Damascus");
  expect(data.interviewId).toBeTruthy();
  expect(data.applicationId).toBeTruthy();
});

it("falls back to Asia/Dubai for a missing or bogus zone, and never fails the insert", async () => {
  expect((await scheduleFor(null)).body).toContain("20:00 Asia/Dubai"); // UTC+4
  expect((await scheduleFor("Mars/Olympus")).body).toContain("Asia/Dubai");
  expect((await scheduleFor("")).body).toContain("Asia/Dubai");
});

it("lets a user write their own timezone but not someone else's", async () => {
  const a = await makeUser("job_seeker");
  const b = await makeUser("job_seeker");
  const { error } = await a.client.from("profiles").update({ timezone: "Asia/Riyadh" }).eq("id", a.id);
  expect(error).toBeNull();
  await a.client.from("profiles").update({ timezone: "Asia/Tokyo" }).eq("id", b.id);
  const { data } = await service().from("profiles").select("id, timezone").in("id", [a.id, b.id]);
  const byId = Object.fromEntries((data ?? []).map((r) => [r.id, r.timezone]));
  expect(byId[a.id]).toBe("Asia/Riyadh");
  expect(byId[b.id]).toBeNull();
});
