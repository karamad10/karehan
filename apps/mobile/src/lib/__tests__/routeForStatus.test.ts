import { routeForStatus } from "../routeForStatus";

describe("routeForStatus", () => {
  it("sends signed-out users to role selection", () => {
    expect(routeForStatus("signedOut", null, null)).toBe("/(auth)/role");
  });
  it("sends unverified users to verify-email", () => {
    expect(routeForStatus("unverified", null, null)).toBe("/(verify)/verify-email");
  });
  it("sends signed-in seekers to the seeker tabs", () => {
    expect(routeForStatus("signedIn", "job_seeker", true)).toBe("/(seeker)/home");
  });
  it("sends signed-in employers to the employer tabs", () => {
    expect(routeForStatus("signedIn", "employer", true)).toBe("/(employer)/home");
  });
  it("sends new seekers to profile setup", () => {
    expect(routeForStatus("signedIn", "job_seeker", false)).toBe("/(seeker)/profile-setup");
  });
  it("sends new employers to company setup", () => {
    expect(routeForStatus("signedIn", "employer", false)).toBe("/(employer)/company-setup");
  });
  it("returns null while loading", () => {
    expect(routeForStatus("loading", null, null)).toBeNull();
  });
  it("sends recovering users to set-new-password", () => {
    expect(routeForStatus("recovering", null, null)).toBe("/(auth)/set-new-password");
  });
});
