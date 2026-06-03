import { ROLES, SIGNUP_ROLES } from "../roles";

describe("roles", () => {
  it("lists all database roles in stable order", () => {
    expect(ROLES).toEqual(["job_seeker", "employer", "admin"]);
  });

  it("allows only public signup roles", () => {
    expect(SIGNUP_ROLES).toEqual(["job_seeker", "employer"]);
    expect(SIGNUP_ROLES).not.toContain("admin");
  });
});
