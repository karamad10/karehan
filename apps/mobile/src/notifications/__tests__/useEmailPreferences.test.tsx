import { act, renderHook, waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { useEmailPreferences } from "../useEmailPreferences";

const mockMaybeSingle = jest.fn();
const mockRpc = jest.fn();
let mockFocus: (() => void) | undefined;

jest.mock("expo-router", () => ({ useFocusEffect: (cb: () => void) => { mockFocus = cb; } }));
jest.mock("../../auth/useAuth", () => ({ useAuth: () => ({ userId: "u1" }) }));
jest.mock("../../lib/supabase", () => ({
  supabase: {
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: mockMaybeSingle }) }) }),
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));

function wrapper({ children }: { children: ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 60_000, refetchOnMount: false } } });
  return <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
}

const row = (on: boolean, frequency: string) => ({ data: { job_match_email: on, job_match_frequency: frequency }, error: null });

beforeEach(() => {
  mockMaybeSingle.mockReset();
  mockRpc.mockReset().mockResolvedValue({ error: null });
});

it("no row yet means on, daily", async () => {
  mockMaybeSingle.mockResolvedValue({ data: null, error: null });
  const { result } = renderHook(() => useEmailPreferences(), { wrapper });
  await waitFor(() => expect(result.current.data).toEqual({ on: true, frequency: "daily" }));
});

it("shows a change made on the website when the screen comes back into view", async () => {
  mockMaybeSingle.mockResolvedValueOnce(row(true, "daily")).mockResolvedValue(row(false, "daily"));
  const { result } = renderHook(() => useEmailPreferences(), { wrapper });
  await waitFor(() => expect(result.current.data?.on).toBe(true));
  await act(async () => mockFocus?.());
  await waitFor(() => expect(result.current.data?.on).toBe(false));
});

it("re-reads when the app returns to the foreground", async () => {
  const listeners: ((s: string) => void)[] = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_e, fn) => {
    listeners.push(fn as (s: string) => void);
    return { remove: jest.fn() } as never;
  });
  mockMaybeSingle.mockResolvedValueOnce(row(true, "weekly")).mockResolvedValue(row(false, "weekly"));
  const { result } = renderHook(() => useEmailPreferences(), { wrapper });
  await waitFor(() => expect(result.current.data?.on).toBe(true));
  await act(async () => listeners.forEach((fn) => fn("active")));
  await waitFor(() => expect(result.current.data?.on).toBe(false));
});

it("saves through set_my_email_prefs, keeping the other setting", async () => {
  mockMaybeSingle.mockResolvedValue(row(true, "weekly"));
  const { result } = renderHook(() => useEmailPreferences(), { wrapper });
  await waitFor(() => expect(result.current.data?.frequency).toBe("weekly"));
  await act(async () => result.current.set({ on: false }));
  expect(mockRpc).toHaveBeenCalledWith("set_my_email_prefs", { p_on: false, p_frequency: "weekly" });
});
