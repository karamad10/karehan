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
