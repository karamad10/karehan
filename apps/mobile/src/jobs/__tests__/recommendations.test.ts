import { rankRecommendedJobs, scoreRecommendedJob } from "../recommendations";

it("prioritizes nearby jobs that match the seeker profile", () => {
  const jobs = [
    { id: "remote", title: "Operations Coordinator", location_mode: "remote", location_text: "Remote", created_at: "2026-01-01", job_skills: [] },
    { id: "match", title: "React Native Engineer", location_mode: "hybrid", location_text: "Dubai Marina", created_at: "2026-01-01", job_skills: [{ skills: { name: "React Native" } }] },
  ];

  const ranked = rankRecommendedJobs(jobs, {
    location: "Dubai Marina",
    headline: "Mobile engineer",
    skills: ["React Native"],
  });

  expect(ranked[0].id).toBe("match");
  expect(ranked[0].recommendationReason).toBe("Near you");
});

it("falls back to suggested jobs when the profile has no signals", () => {
  const scored = scoreRecommendedJob(
    { title: "Customer Support", location_mode: "on_site", location_text: "Riyadh", created_at: "2020-01-01", job_skills: [] },
    {},
    0,
  );

  expect(scored.reason).toBe("Suggested role");
});
