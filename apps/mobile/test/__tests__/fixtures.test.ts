import { createMockProfile, createMockSession, createMockUser } from "../fixtures";

describe("mobile test fixtures", () => {
  it("creates a confirmed mock user", () => {
    expect(createMockUser()).toEqual(expect.objectContaining({
      id: "user-1",
      email_confirmed_at: expect.any(String),
    }));
  });

  it("creates a session containing the mock user", () => {
    expect(createMockSession()).toEqual(expect.objectContaining({
      access_token: "access-token",
      user: expect.objectContaining({ id: "user-1" }),
    }));
  });

  it("creates role-specific profile rows", () => {
    expect(createMockProfile({ role: "employer" })).toEqual(expect.objectContaining({
      role: "employer",
      status: "active",
    }));
  });
});
