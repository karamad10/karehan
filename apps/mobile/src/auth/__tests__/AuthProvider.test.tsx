import { useEffect } from "react";
import { render, screen, waitFor, act } from "@testing-library/react-native";
import { Text } from "react-native";
import * as SecureStore from "expo-secure-store";
import type { Session } from "@supabase/supabase-js";
// `jest.mock` calls below are hoisted above these, so the provider gets the mocks.
import { AuthProvider } from "../AuthProvider";
import { useAuth } from "../useAuth";

/**
 * Regression tests for the blank screen that appeared "randomly here and
 * there".
 *
 * `RootLayout` swaps the whole `<Slot />` for the boot screen whenever status is
 * "loading", so anything that flips a signed-in user back to "loading" unmounts
 * the navigator and drops them out of whatever screen they were on. Two things
 * used to do that: any new `Session` object (a token refresh, an app resume),
 * and a profile row that failed to load, which pinned the status to "loading"
 * with nothing left to retry it.
 */

type AuthCallback = (event: string, session: Session | null) => void;

const session = (userId: string): Session =>
  ({
    user: { id: userId, email_confirmed_at: "2026-01-01T00:00:00Z" },
    access_token: `token-for-${userId}-${Math.random()}`,
  }) as unknown as Session;

let mockAuthCallback: AuthCallback = () => {};
let mockProfileResponse: { data: unknown; error: unknown } = {
  data: { role: "seeker", status: "active", onboarding_completed: true },
  error: null,
};
let mockCurrentSession: Session | null = null;
const mockSignUp = jest.fn(async (_args: unknown) => ({ data: { user: { identities: [{}] }, session: null }, error: null }));
const mockVerifyOtp = jest.fn(async (_args: { type: string }) => ({ data: { session: null }, error: null as { message: string } | null }));
const mockSignOut = jest.fn(async () => ({ error: null }));
const mockProfileUpdate = jest.fn((_payload: Record<string, unknown>) => {});

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockCurrentSession } })),
      signUp: (args: unknown) => mockSignUp(args),
      verifyOtp: (args: { type: string }) => mockVerifyOtp(args),
      signOut: () => mockSignOut(),
      onAuthStateChange: (cb: AuthCallback) => {
        mockAuthCallback = cb;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => mockProfileResponse,
        }),
      }),
      update: (payload: Record<string, unknown>) => {
        // Lazy, like the real client: nothing is sent until it is awaited or .then()ed.
        const send = async () => { mockProfileUpdate(payload); return { error: null }; };
        return { eq: () => ({ then: (ok: (v: unknown) => unknown, fail?: (e: unknown) => unknown) => send().then(ok, fail) }) };
      },
    }),
    rpc: jest.fn(),
  },
}));

jest.mock("expo-linking", () => ({
  getInitialURL: async () => null,
  addEventListener: () => ({ remove: jest.fn() }),
}));
jest.mock("expo-auth-session", () => ({ makeRedirectUri: () => "talentsouq://" }));
jest.mock("expo-apple-authentication", () => ({}));
jest.mock("expo-crypto", () => ({}));
jest.mock("expo-web-browser", () => ({}));
// An in-memory SecureStore: the pending-verification address has to survive a
// remount inside a test the same way it survives closing the app.
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __esModule: true,
    setItemAsync: jest.fn(async (k: string, v: string) => { store.set(k, v); }),
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    deleteItemAsync: jest.fn(async (k: string) => { store.delete(k); }),
  };
});

jest.mock("../pendingOAuthRole", () => ({
  savePendingOAuthRole: jest.fn(),
  takePendingOAuthRole: jest.fn(async () => null),
}));

function StatusProbe() {
  const { status, role, pendingVerificationEmail } = useAuth();
  return <Text>{`status:${status} role:${role ?? "none"} pending:${pendingVerificationEmail ?? "none"}`}</Text>;
}

/** Exposes the auth actions a screen would call. */
let auth: ReturnType<typeof useAuth>;
function ActionProbe() {
  const value = useAuth();
  useEffect(() => { auth = value; }, [value]);
  return null;
}

function renderSignedOut() {
  mockCurrentSession = null;
  return render(
    <AuthProvider>
      <StatusProbe />
      <ActionProbe />
    </AuthProvider>,
  );
}

function renderProvider() {
  return render(
    <AuthProvider>
      <StatusProbe />
    </AuthProvider>,
  );
}

beforeEach(async () => {
  jest.clearAllMocks();
  // The mocked SecureStore is module-level, so a pending address left behind by
  // one test would decide the next one's starting status.
  await SecureStore.deleteItemAsync("talentsouq.pending-verification-email");
  mockCurrentSession = session("user-1");
  mockProfileResponse = {
    data: { role: "seeker", status: "active", onboarding_completed: true },
    error: null,
  };
});

// Report RPT-2026-014 §7: the interview notification is formatted in the
// seeker's zone, which the server only knows because the app writes it here.
it("records the device timezone with the session's activity touch", async () => {
  renderProvider();
  await waitFor(() => expect(mockProfileUpdate).toHaveBeenCalled());
  const payload = mockProfileUpdate.mock.calls[0]![0];
  expect(typeof payload.last_active_at).toBe("string");
  expect(payload.timezone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
});

it("stays signed in when the token refreshes", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText(/^status:signedIn role:seeker/)).toBeTruthy());

  // What supabase-js does roughly hourly, and on every return from the
  // background: same user, brand-new Session object.
  await act(async () => {
    mockAuthCallback("TOKEN_REFRESHED", session("user-1"));
  });

  // The user did not change, so nothing about where they are should change
  // either — above all, no drop back to the boot screen. The profile is re-read
  // in the background (a suspension can land while the app is open), but that
  // read only ever replaces the value; it never un-gates the UI.
  expect(screen.getByText(/^status:signedIn role:seeker/)).toBeTruthy();
});

it("picks up a suspension that lands while the app is open", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText(/^status:signedIn role:seeker/)).toBeTruthy());

  mockProfileResponse = {
    data: { role: "seeker", status: "suspended", onboarding_completed: true },
    error: null,
  };
  await act(async () => {
    mockAuthCallback("TOKEN_REFRESHED", session("user-1"));
  });

  await waitFor(() => expect(screen.getByText(/^status:suspended role:seeker/)).toBeTruthy());
});

it("reloads the profile when the user actually changes", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText(/^status:signedIn role:seeker/)).toBeTruthy());

  mockProfileResponse = {
    data: { role: "employer", status: "active", onboarding_completed: true },
    error: null,
  };
  await act(async () => {
    mockAuthCallback("SIGNED_IN", session("user-2"));
  });

  // A different user means a different profile — never the previous one's role.
  await waitFor(() => expect(screen.getByText(/^status:signedIn role:employer/)).toBeTruthy());
});

it("surfaces a retryable error instead of spinning forever when the profile will not load", async () => {
  mockProfileResponse = { data: null, error: { message: "network" } };
  renderProvider();

  // Three attempts with backoff, then a status the UI can render a retry for.
  await waitFor(() => expect(screen.getByText(/^status:profileError role:none/)).toBeTruthy(), { timeout: 10000 });
});

it("does not serve the previous account's role after sign-out", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText(/^status:signedIn role:seeker/)).toBeTruthy());

  await act(async () => {
    mockAuthCallback("SIGNED_OUT", null);
  });

  expect(screen.getByText(/^status:signedOut role:none/)).toBeTruthy();
});

/**
 * Sign-up used to end here: Supabase returns no session when the project
 * requires confirmation, the user read as plainly signed out, and the root
 * guard sent them back to the role picker — so the verify screen, and the
 * resend button on it, were unreachable unless the emailed link happened to be
 * opened on the device.
 */
it("parks a sign-up that is waiting on confirmation as unverified", async () => {
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());

  await act(async () => {
    await auth.signUpWithEmail("  New@B.com ", "Sup3rSecret", "job_seeker");
  });

  await waitFor(() => expect(screen.getByText("status:unverified role:none pending:new@b.com")).toBeTruthy());
});

it("reports an address that already has an account instead of claiming an email was sent", async () => {
  mockSignUp.mockResolvedValueOnce({ data: { user: { identities: [] }, session: null }, error: null });
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());

  let result: { error?: string } = {};
  await act(async () => {
    result = await auth.signUpWithEmail("member@b.com", "Sup3rSecret", "job_seeker");
  });

  expect(result.error).toMatch(/already registered/i);
  // Nothing is pending: there is no code coming, so the verify screen would be a dead end.
  expect(screen.getByText(/pending:none/)).toBeTruthy();
});

it("survives a restart while waiting on a code", async () => {
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());
  await act(async () => {
    await auth.signUpWithEmail("new@b.com", "Sup3rSecret", "job_seeker");
  });
  await waitFor(() => expect(screen.getByText(/pending:new@b.com/)).toBeTruthy());

  screen.unmount();
  renderSignedOut();
  await waitFor(() => expect(screen.getByText("status:unverified role:none pending:new@b.com")).toBeTruthy());
});

/**
 * A code minted by `resend` (or by a project mailing the magic-link template)
 * is an "email" OTP, not a "signup" one, and GoTrue rejects the wrong type as
 * if the digits were wrong — the same code working one minute and failing the
 * next is what "verification is flaky" looked like from the outside.
 */
it("retries a rejected signup OTP as an email OTP before giving up", async () => {
  mockVerifyOtp.mockImplementationOnce(async () => ({ data: { session: null }, error: { message: "Token has expired or is invalid" } }));
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());

  let result: { error?: string } = {};
  await act(async () => {
    result = await auth.verifyEmailOtp("new@b.com", " 12345678 ");
  });

  expect(result.error).toBeUndefined();
  expect(mockVerifyOtp).toHaveBeenNthCalledWith(1, { email: "new@b.com", token: "12345678", type: "signup" });
  expect(mockVerifyOtp).toHaveBeenNthCalledWith(2, { email: "new@b.com", token: "12345678", type: "email" });
});

it("surfaces a genuinely wrong code after both attempts fail", async () => {
  const rejected = { data: { session: null }, error: { message: "Token has expired or is invalid" } };
  mockVerifyOtp.mockResolvedValueOnce(rejected).mockResolvedValueOnce(rejected);
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());

  let result: { error?: string } = {};
  await act(async () => {
    result = await auth.verifyEmailOtp("new@b.com", "000000");
  });

  expect(result.error).toMatch(/expired or is invalid/i);
});

it("drops the pending address when the user backs out to a different account", async () => {
  renderSignedOut();
  await waitFor(() => expect(screen.getByText(/^status:signedOut/)).toBeTruthy());
  await act(async () => { await auth.signUpWithEmail("new@b.com", "Sup3rSecret", "job_seeker"); });
  await waitFor(() => expect(screen.getByText(/pending:new@b.com/)).toBeTruthy());

  await act(async () => { await auth.signOut(); });

  await waitFor(() => expect(screen.getByText("status:signedOut role:none pending:none")).toBeTruthy());
});
