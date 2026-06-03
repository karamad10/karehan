import { routeForStatus } from "../routeForStatus";

describe("routeForStatus", () => {
  it("sends signed-out users to role selection", () => {
    expect(routeForStatus("signedOut", null)).toBe("/(auth)/role");
  });
  it("sends unverified users to verify-email", () => {
    expect(routeForStatus("unverified", null)).toBe("/(verify)/verify-email");
  });
  it("sends signed-in seekers to the seeker tabs", () => {
    expect(routeForStatus("signedIn", "job_seeker")).toBe("/(seeker)/jobs");
  });
  it("sends signed-in employers to the employer tabs", () => {
    expect(routeForStatus("signedIn", "employer")).toBe("/(employer)/dashboard");
  });
  it("returns null while loading", () => {
    expect(routeForStatus("loading", null)).toBeNull();
  });
  it("sends recovering users to set-new-password", () => {
    expect(routeForStatus("recovering", null)).toBe("/(auth)/set-new-password");
  });
});
