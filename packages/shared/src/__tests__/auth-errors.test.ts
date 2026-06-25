import { authErrorMessage } from "../auth-errors";

describe("authErrorMessage", () => {
  it("maps invalid credentials to a vague message", () => {
    expect(authErrorMessage("Invalid login credentials")).toBe("Incorrect email or password.");
  });
  it("maps unconfirmed email", () => {
    expect(authErrorMessage("Email not confirmed")).toMatch(/confirm your email/i);
  });
  it("maps already-registered", () => {
    expect(authErrorMessage("User already registered")).toMatch(/already registered/i);
  });
  it("maps rate limiting", () => {
    expect(authErrorMessage("For security purposes, you can only request this after 60 seconds")).toMatch(/too many attempts/i);
  });
  it("falls back to the raw message when unknown", () => {
    expect(authErrorMessage("Some novel error")).toBe("Some novel error");
  });
  it("handles empty input", () => {
    expect(authErrorMessage("")).toMatch(/something went wrong/i);
    expect(authErrorMessage(null)).toMatch(/something went wrong/i);
  });
});
