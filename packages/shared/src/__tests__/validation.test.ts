import { signUpSchema, loginSchema, newPasswordSchema } from "../validation";

describe("signUpSchema", () => {
  it("requires a name", () => {
    expect(signUpSchema.safeParse({ email: "a@b.com", password: "Sup3rSecret", role: "job_seeker" }).success).toBe(false);
    expect(signUpSchema.safeParse({ full_name: " A ", email: "a@b.com", password: "Sup3rSecret", role: "job_seeker" }).success).toBe(false);
  });

  it("accepts a valid seeker signup", () => {
    const r = signUpSchema.safeParse({
      full_name: "Sahar Kassis", email: "a@b.com", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a short password", () => {
    const r = signUpSchema.safeParse({
      full_name: "Sahar Kassis", email: "a@b.com", password: "short", role: "employer",
    });
    expect(r.success).toBe(false);
  });

  it("rejects an invalid role", () => {
    const r = signUpSchema.safeParse({
      full_name: "Sahar Kassis", email: "a@b.com", password: "Sup3rSecret", role: "admin",
    });
    expect(r.success).toBe(false);
  });

  it("rejects a malformed email", () => {
    const r = signUpSchema.safeParse({
      full_name: "Sahar Kassis", email: "nope", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(false);
  });

  it("rejects reserved test email domains that cannot receive confirmation mail", () => {
    const r = signUpSchema.safeParse({
      full_name: "Sahar Kassis", email: "person@example.com", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(false);
  });
});

describe("loginSchema", () => {
  it("requires email and password", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });
});

describe("newPasswordSchema", () => {
  it("requires matching confirmation", () => {
    const r = newPasswordSchema.safeParse({ password: "Sup3rSecret", confirm: "different" });
    expect(r.success).toBe(false);
  });
});
