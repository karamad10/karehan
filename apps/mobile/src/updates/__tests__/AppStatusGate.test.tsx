import { act, render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { Linking, Text } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { AppStatusGate } from "../AppStatusGate";
import { InLanguage } from "../../i18n/testing";

const mockRpc = jest.fn();
let mockRuntimeVersion: string | null = "1.0.0";

jest.mock("../../lib/supabase", () => ({ supabase: { rpc: (...args: unknown[]) => mockRpc(...args) } }));
jest.mock("expo-updates", () => ({
  get runtimeVersion() {
    return mockRuntimeVersion;
  },
}));
const mockStore = new Map<string, string>();
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockStore.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockStore.set(k, v),
  },
}));

const status = (over: Record<string, unknown> = {}) => ({
  data: {
    maintenance: { enabled: false, message_en: "", message_ar: "" },
    versions: { min_ios: "1.0.0", min_android: "1.0.0", latest_ios: "1.0.0", latest_android: "1.0.0" },
    is_admin: false,
    ...over,
  },
  error: null,
});

const clients: QueryClient[] = [];

/** Wait until the status query has finished, so its result lands inside act(). */
async function settled() {
  await waitFor(() => expect(clients.at(-1)!.isFetching()).toBe(0), { timeout: 4000 }); // the gate retries once after ~1s
  await act(async () => {});
}

function renderGate(language: "en" | "ar" = "en") {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  clients.push(qc);
  const ui = (children: ReactNode) => (
    <QueryClientProvider client={qc}>
      <InLanguage language={language}>{children}</InLanguage>
    </QueryClientProvider>
  );
  return render(
    ui(
      <AppStatusGate>
        <Text>The app</Text>
      </AppStatusGate>,
    ),
  );
}

afterEach(() => {
  // Stop the 5-minute refetch timer and cached queries so Jest can exit on its own.
  clients.splice(0).forEach((qc) => qc.clear());
});

beforeEach(() => {
  mockStore.clear();
  mockRpc.mockReset();
  mockRuntimeVersion = "1.0.0";
});

it("shows the app when nothing is switched on", async () => {
  mockRpc.mockResolvedValue(status());
  renderGate();
  await waitFor(() => expect(mockRpc).toHaveBeenCalledWith("get_app_status"));
  await settled();
  expect(screen.getByText("The app")).toBeOnTheScreen();
  expect(screen.queryByTestId("maintenance-screen")).toBeNull();
});

it("fails open: the app still shows when the status can't be loaded", async () => {
  mockRpc.mockResolvedValue({ data: null, error: { message: "network down" } });
  renderGate();
  await waitFor(() => expect(mockRpc).toHaveBeenCalled());
  await settled();
  expect(screen.getByText("The app")).toBeOnTheScreen();
});

it("maintenance replaces the app, shows the admin's message, and can be retried", async () => {
  mockRpc.mockResolvedValue(status({ maintenance: { enabled: true, message_en: "Back at 10:00 Dubai time", message_ar: "" } }));
  renderGate();
  expect(await screen.findByTestId("maintenance-screen")).toBeOnTheScreen();
  expect(screen.getByText("Back at 10:00 Dubai time")).toBeOnTheScreen();
  expect(screen.queryByText("The app")).toBeNull();

  mockRpc.mockResolvedValue(status());
  fireEvent.press(screen.getByText("Try again"));
  expect(await screen.findByText("The app")).toBeOnTheScreen();
});

it("maintenance without a message shows the standard text, in Arabic too", async () => {
  mockRpc.mockResolvedValue(status({ maintenance: { enabled: true, message_en: "", message_ar: "" } }));
  renderGate("ar");
  expect(await screen.findByText("سنعود قريبًا")).toBeOnTheScreen();
});

it("the Arabic message is used in Arabic", async () => {
  mockRpc.mockResolvedValue(status({ maintenance: { enabled: true, message_en: "English text", message_ar: "نص عربي" } }));
  renderGate("ar");
  expect(await screen.findByText("نص عربي")).toBeOnTheScreen();
});

it("admins see the app during maintenance", async () => {
  mockRpc.mockResolvedValue(status({ maintenance: { enabled: true }, is_admin: true }));
  renderGate();
  await waitFor(() => expect(mockRpc).toHaveBeenCalled());
  await settled();
  expect(screen.getByText("The app")).toBeOnTheScreen();
});

it("an old version is blocked with a link to the store", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true);
  mockRpc.mockResolvedValue(status({ versions: { min_ios: "1.0.1", min_android: "1.0.1", latest_ios: "1.0.1", latest_android: "1.0.1" } }));
  renderGate();
  expect(await screen.findByTestId("update-required-screen")).toBeOnTheScreen();
  expect(screen.queryByText("The app")).toBeNull();
  fireEvent.press(screen.getByText(/Update on/));
  expect(open).toHaveBeenCalledWith(expect.stringMatching(/apps\.apple\.com|play\.google\.com/));
});

it("an optional update shows a dismissible banner over the app", async () => {
  mockRpc.mockResolvedValue(status({ versions: { min_ios: "1.0.0", min_android: "1.0.0", latest_ios: "1.1.0", latest_android: "1.1.0" } }));
  renderGate();
  expect(await screen.findByTestId("update-available-banner")).toBeOnTheScreen();
  expect(screen.getByText("The app")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Not now"));
  await waitFor(() => expect(screen.queryByTestId("update-available-banner")).toBeNull());
});

it("a development build (no runtime version) is never blocked", async () => {
  mockRuntimeVersion = null;
  mockRpc.mockResolvedValue(status({ versions: { min_ios: "9.0.0", min_android: "9.0.0" } }));
  renderGate();
  await waitFor(() => expect(mockRpc).toHaveBeenCalled());
  await settled();
  expect(screen.getByText("The app")).toBeOnTheScreen();
});
