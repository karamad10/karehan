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
