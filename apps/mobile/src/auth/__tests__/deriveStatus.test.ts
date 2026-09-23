import { deriveStatus } from "../deriveStatus";

it("loading when not yet initialized", () => {
  expect(deriveStatus({ initialized: false, session: null, emailConfirmed: false })).toBe("loading");
});
it("signedOut when no session", () => {
  expect(deriveStatus({ initialized: true, session: null, emailConfirmed: false })).toBe("signedOut");
});
it("unverified when session exists but email not confirmed", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: false })).toBe("unverified");
});
it("signedIn when session exists and email confirmed", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: true })).toBe("signedIn");
});
it("recovering when session exists and recovering flag set", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: true, recovering: true })).toBe("recovering");
});
it("recovering takes precedence over unverified when recovering flag is set", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: false, recovering: true })).toBe("recovering");
});
it("signedIn when recovering is false (absent)", () => {
  expect(deriveStatus({ initialized: true, session: {} as any, emailConfirmed: true, recovering: false })).toBe("signedIn");
});

// Supabase returns no session when a project requires email confirmation, so a
// user who just signed up is not "signed out" — they are waiting on a code, and
// must be routed to the screen that can resend it.
it("unverified when a sign-up is waiting on confirmation, with no session", () => {
  expect(deriveStatus({
    initialized: true, session: null, emailConfirmed: false, pendingVerificationEmail: "a@b.com",
  })).toBe("unverified");
});
it("signedOut when nothing is pending and there is no session", () => {
  expect(deriveStatus({
    initialized: true, session: null, emailConfirmed: false, pendingVerificationEmail: null,
  })).toBe("signedOut");
});
it("a confirmed session outranks a stale pending address", () => {
  expect(deriveStatus({
    initialized: true, session: {} as any, emailConfirmed: true, pendingVerificationEmail: "a@b.com",
  })).toBe("signedIn");
});
