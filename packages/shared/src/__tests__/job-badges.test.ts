import { jobBadges } from "../job-badges";

const NOW = new Date("2026-06-24T12:00:00Z").getTime();
const daysFromNow = (d: number) => new Date(NOW + d * 86_400_000).toISOString().slice(0, 10);
const daysAgoISO = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

describe("jobBadges", () => {
  it("includes Easy Apply for in-app jobs", () => {
    expect(jobBadges({}, NOW).map((b) => b.key)).toContain("easy_apply");
  });

  it("shows External instead of Easy Apply when the job links off-platform", () => {
    const keys = jobBadges({ apply_url: "https://x.com/jobs/1" }, NOW).map((b) => b.key);
    expect(keys).toContain("external");
    expect(keys).not.toContain("easy_apply");
  });

  it("marks New when posted within 7 days", () => {
    expect(jobBadges({ created_at: daysAgoISO(2) }, NOW).map((b) => b.key)).toContain("new");
  });

  it("does not mark New when older than 7 days", () => {
    expect(jobBadges({ created_at: daysAgoISO(10) }, NOW).map((b) => b.key)).not.toContain("new");
  });

  it("marks Closing soon when the deadline is within 7 days", () => {
    expect(jobBadges({ application_deadline: daysFromNow(3) }, NOW).map((b) => b.key)).toContain("closing");
  });

  it("does not mark Closing soon for far-off or past deadlines", () => {
    expect(jobBadges({ application_deadline: daysFromNow(30) }, NOW).map((b) => b.key)).not.toContain("closing");
    expect(jobBadges({ application_deadline: daysFromNow(-1) }, NOW).map((b) => b.key)).not.toContain("closing");
  });
});
