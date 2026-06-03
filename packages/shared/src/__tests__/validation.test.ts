import { loginSchema, newPasswordSchema, resetRequestSchema, signUpSchema } from "../validation";

describe("signUpSchema", () => {
  it("accepts a valid seeker signup", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a short password", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "short", role: "employer",
    });
    expect(r.success).toBe(false);
  });

  it("rejects an invalid role", () => {
    const r = signUpSchema.safeParse({
      email: "a@b.com", password: "Sup3rSecret", role: "admin",
    });
    expect(r.success).toBe(false);
  });

  it("rejects a malformed email", () => {
    const r = signUpSchema.safeParse({
      email: "nope", password: "Sup3rSecret", role: "job_seeker",
    });
    expect(r.success).toBe(false);
  });

  it("accepts a valid employer signup", () => {
    expect(signUpSchema.safeParse({
      email: "hr@company.com", password: "Sup3rSecret", role: "employer",
    }).success).toBe(true);
  });
});

describe("loginSchema", () => {
  it("requires email and password", () => {
    expect(loginSchema.safeParse({ email: "", password: "" }).success).toBe(false);
  });

  it("accepts a valid login", () => {
    expect(loginSchema.safeParse({ email: "a@b.com", password: "x" }).success).toBe(true);
  });
});

describe("newPasswordSchema", () => {
  it("requires matching confirmation", () => {
    const r = newPasswordSchema.safeParse({ password: "Sup3rSecret", confirm: "different" });
    expect(r.success).toBe(false);
  });

  it("accepts matching passwords with minimum length", () => {
    expect(newPasswordSchema.safeParse({ password: "Sup3rSecret", confirm: "Sup3rSecret" }).success).toBe(true);
  });

  it("rejects a matching but short password", () => {
    expect(newPasswordSchema.safeParse({ password: "short", confirm: "short" }).success).toBe(false);
  });
});

describe("resetRequestSchema", () => {
  it("accepts a valid email address", () => {
    expect(resetRequestSchema.safeParse({ email: "a@b.com" }).success).toBe(true);
  });

  it("rejects a malformed email address", () => {
    expect(resetRequestSchema.safeParse({ email: "nope" }).success).toBe(false);
  });
});
