import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import * as SecureStore from "expo-secure-store";
import { PUSH_PROMPT_DISMISSED_KEY, enablePushNotifications, usePushRegistration } from "../usePushRegistration";

jest.mock("expo-device", () => ({ isDevice: true }));
jest.mock("expo-constants", () => ({ __esModule: true, default: { expoConfig: { extra: { eas: { projectId: "p" } } } } }));
jest.mock("expo-notifications", () => ({
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  getExpoPushTokenAsync: jest.fn(async () => ({ data: "ExponentPushToken[x]" })),
}));
jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (k: string) => store.get(k) ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => { store.set(k, v); }),
    deleteItemAsync: jest.fn(async (k: string) => { store.delete(k); }),
  };
});
const mockUpsert = jest.fn(async () => ({ error: null }));
jest.mock("../../lib/supabase", () => ({
  supabase: { from: () => ({ upsert: mockUpsert, delete: () => ({ eq: async () => ({ error: null }) }) }) },
}));

const getPermissions = Notifications.getPermissionsAsync as jest.Mock;
const requestPermissions = Notifications.requestPermissionsAsync as jest.Mock;

beforeEach(async () => {
  jest.clearAllMocks();
  await SecureStore.deleteItemAsync(PUSH_PROMPT_DISMISSED_KEY);
  requestPermissions.mockResolvedValue({ status: "granted" });
});

it("registers silently when permission is already granted, and never prompts", async () => {
  getPermissions.mockResolvedValue({ status: "granted", canAskAgain: true });
  const { result } = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await waitFor(() => expect(mockUpsert).toHaveBeenCalled());
  expect(requestPermissions).not.toHaveBeenCalled();
  expect(result.current.needsPrompt).toBe(false);
});

it("does not ask at boot: it explains first, and only after onboarding", async () => {
  getPermissions.mockResolvedValue({ status: "undetermined", canAskAgain: true });
  const before = renderHook(() => usePushRegistration("u1", { mayAsk: false }));
  await act(async () => {});
  expect(before.result.current.needsPrompt).toBe(false);
  before.unmount();

  const after = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await waitFor(() => expect(after.result.current.needsPrompt).toBe(true));
  expect(requestPermissions).not.toHaveBeenCalled();
});

it("asks the system exactly once when the user taps Turn on", async () => {
  getPermissions.mockResolvedValue({ status: "undetermined", canAskAgain: true });
  const { result } = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await waitFor(() => expect(result.current.needsPrompt).toBe(true));
  await act(async () => { await result.current.accept(); });
  expect(requestPermissions).toHaveBeenCalledTimes(1);
  expect(mockUpsert).toHaveBeenCalled();
  expect(result.current.needsPrompt).toBe(false);
});

it("never re-prompts after Not now", async () => {
  getPermissions.mockResolvedValue({ status: "undetermined", canAskAgain: true });
  const first = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await waitFor(() => expect(first.result.current.needsPrompt).toBe(true));
  await act(async () => { await first.result.current.dismiss(); });
  first.unmount();

  const next = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await act(async () => {});
  expect(next.result.current.needsPrompt).toBe(false);
  expect(requestPermissions).not.toHaveBeenCalled();
});

it("leaves a user who denied at the OS level alone", async () => {
  getPermissions.mockResolvedValue({ status: "denied", canAskAgain: true });
  const { result } = renderHook(() => usePushRegistration("u1", { mayAsk: true }));
  await act(async () => {});
  expect(result.current.needsPrompt).toBe(false);
  expect(requestPermissions).not.toHaveBeenCalled();
});

it("still lets the settings switch ask, even after Not now", async () => {
  await SecureStore.setItemAsync(PUSH_PROMPT_DISMISSED_KEY, "1");
  getPermissions.mockResolvedValue({ status: "undetermined", canAskAgain: true });
  await expect(enablePushNotifications("u1")).resolves.toBe(true);
  expect(requestPermissions).toHaveBeenCalledTimes(1);
  expect(mockUpsert).toHaveBeenCalled();
});
