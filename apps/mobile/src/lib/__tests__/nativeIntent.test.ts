import { redirectSystemPath } from "../../../app/+native-intent";

const go = (path: string) => redirectSystemPath({ path, initial: true });

describe("redirectSystemPath", () => {
  it("opens a shared job link on the job screen", () => {
    expect(go("https://talentsouq.it.com/jobs/abc")).toBe("/(seeker)/job-detail?id=abc");
  });

  it("keeps the job match email's tracking", () => {
    expect(go("https://talentsouq.it.com/jobs/abc?src=email&s=send-1")).toBe(
      "/(seeker)/job-detail?id=abc&src=email&s=send-1",
    );
  });

  it("drops anything else in the query", () => {
    expect(go("/jobs/abc?utm_source=x")).toBe("/(seeker)/job-detail?id=abc");
    expect(go("/jobs/abc?src=email")).toBe("/(seeker)/job-detail?id=abc");
  });

  it("passes other links through", () => {
    expect(go("/invite?token=1")).toBe("/invite?token=1");
  });
});
