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
  it("maps confirmation email delivery failures", () => {
    expect(authErrorMessage("Error sending confirmation email")).toMatch(/real inbox address/i);
  });
  it("does not expose OAuth provider configuration errors", () => {
    expect(authErrorMessage('oauth2: "invalid_client" "The provided client secret is invalid."'))
      .toBe("This sign-in provider is temporarily unavailable. Please try another sign-in method.");
  });
  it("falls back to the raw message when unknown", () => {
    expect(authErrorMessage("Some novel error")).toBe("Some novel error");
  });
  it("handles empty input", () => {
    expect(authErrorMessage("")).toMatch(/something went wrong/i);
    expect(authErrorMessage(null)).toMatch(/something went wrong/i);
  });
});
