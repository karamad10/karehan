import { z } from "zod";
import { SIGNUP_ROLES } from "./roles";

const password = z.string().min(8, "Password must be at least 8 characters");
const reservedEmailDomains = new Set(["example.com", "example.net", "example.org"]);
const signupEmail = z.string()
  .trim()
  .email()
  .refine(
    (value) => !reservedEmailDomains.has(value.split("@").at(-1)?.toLowerCase() ?? ""),
    "Use a real email address where you can receive the confirmation code",
  );

export const signUpSchema = z.object({
  // Asked at sign-up: 16 of 35 email sign-ups had no name anywhere, so their
  // profile said "Your profile" and employers saw "Candidate".
  full_name: z.string().trim().min(2, "Enter your full name").max(120),
  email: signupEmail,
  password,
  role: z.enum(SIGNUP_ROLES),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const resetRequestSchema = z.object({ email: z.string().email() });

export const newPasswordSchema = z
  .object({ password, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });
