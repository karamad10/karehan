import { render, screen, waitFor, act } from "@testing-library/react-native";
import { Text } from "react-native";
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

jest.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockCurrentSession } })),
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
      update: () => ({ eq: async () => ({ error: null }) }),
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
jest.mock("../pendingOAuthRole", () => ({
  savePendingOAuthRole: jest.fn(),
  takePendingOAuthRole: jest.fn(async () => null),
}));

function StatusProbe() {
  const { status, role } = useAuth();
  return <Text>{`status:${status} role:${role ?? "none"}`}</Text>;
}

function renderProvider() {
  return render(
    <AuthProvider>
      <StatusProbe />
    </AuthProvider>,
  );
}

beforeEach(() => {
  mockCurrentSession = session("user-1");
  mockProfileResponse = {
    data: { role: "seeker", status: "active", onboarding_completed: true },
    error: null,
  };
});

it("stays signed in when the token refreshes", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText("status:signedIn role:seeker")).toBeTruthy());

  // What supabase-js does roughly hourly, and on every return from the
  // background: same user, brand-new Session object.
  await act(async () => {
    mockAuthCallback("TOKEN_REFRESHED", session("user-1"));
  });

  // The user did not change, so nothing about where they are should change
  // either — above all, no drop back to the boot screen. The profile is re-read
  // in the background (a suspension can land while the app is open), but that
  // read only ever replaces the value; it never un-gates the UI.
  expect(screen.getByText("status:signedIn role:seeker")).toBeTruthy();
});

it("picks up a suspension that lands while the app is open", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText("status:signedIn role:seeker")).toBeTruthy());

  mockProfileResponse = {
    data: { role: "seeker", status: "suspended", onboarding_completed: true },
    error: null,
  };
  await act(async () => {
    mockAuthCallback("TOKEN_REFRESHED", session("user-1"));
  });

  await waitFor(() => expect(screen.getByText("status:suspended role:seeker")).toBeTruthy());
});

it("reloads the profile when the user actually changes", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText("status:signedIn role:seeker")).toBeTruthy());

  mockProfileResponse = {
    data: { role: "employer", status: "active", onboarding_completed: true },
    error: null,
  };
  await act(async () => {
    mockAuthCallback("SIGNED_IN", session("user-2"));
  });

  // A different user means a different profile — never the previous one's role.
  await waitFor(() => expect(screen.getByText("status:signedIn role:employer")).toBeTruthy());
});

it("surfaces a retryable error instead of spinning forever when the profile will not load", async () => {
  mockProfileResponse = { data: null, error: { message: "network" } };
  renderProvider();

  // Three attempts with backoff, then a status the UI can render a retry for.
  await waitFor(() => expect(screen.getByText("status:profileError role:none")).toBeTruthy(), { timeout: 10000 });
});

it("does not serve the previous account's role after sign-out", async () => {
  renderProvider();
  await waitFor(() => expect(screen.getByText("status:signedIn role:seeker")).toBeTruthy());

  await act(async () => {
    mockAuthCallback("SIGNED_OUT", null);
  });

  expect(screen.getByText("status:signedOut role:none")).toBeTruthy();
});
