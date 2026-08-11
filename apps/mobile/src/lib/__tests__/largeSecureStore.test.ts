import { LargeSecureStore } from "../largeSecureStore";

const mockAsyncValues = new Map<string, string>();
const mockSecureValues = new Map<string, string>();

jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: jest.fn((key: string) => Promise.resolve(mockAsyncValues.get(key) ?? null)),
  setItem: jest.fn((key: string, value: string) => {
    mockAsyncValues.set(key, value);
    return Promise.resolve();
  }),
  removeItem: jest.fn((key: string) => {
    mockAsyncValues.delete(key);
    return Promise.resolve();
  }),
}));

// Mirror native SecureStore key validation so an invalid key (e.g. a ":" in the
// prefix) fails the test the same way it fails on device.
const ensureValidKey = (key: string) => {
  if (!key || !/^[A-Za-z0-9._-]+$/.test(key)) {
    throw new Error(
      'Invalid key provided to SecureStore. Keys must not be empty and contain only alphanumeric characters, ".", "-", and "_".',
    );
  }
};

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn((key: string) => {
    ensureValidKey(key);
    return Promise.resolve(mockSecureValues.get(key) ?? null);
  }),
  setItemAsync: jest.fn((key: string, value: string) => {
    ensureValidKey(key);
    mockSecureValues.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
    ensureValidKey(key);
    mockSecureValues.delete(key);
    return Promise.resolve();
  }),
}));

describe("LargeSecureStore", () => {
  beforeEach(() => {
    mockAsyncValues.clear();
    mockSecureValues.clear();
  });

  it("round-trips a session without storing plaintext in AsyncStorage", async () => {
    const store = new LargeSecureStore();
    const session = JSON.stringify({ access_token: "a".repeat(5000), refresh_token: "refresh" });

    await store.setItem("session", session);

    expect(mockAsyncValues.get("session")).not.toContain("access_token");
    await expect(store.getItem("session")).resolves.toBe(session);
  });

  it("migrates a legacy SecureStore value without signing the user out", async () => {
    mockSecureValues.set("session", "legacy-session");
    const store = new LargeSecureStore();

    await expect(store.getItem("session")).resolves.toBe("legacy-session");
    expect(mockSecureValues.has("session")).toBe(false);
    expect(mockAsyncValues.has("session")).toBe(true);
    await expect(store.getItem("session")).resolves.toBe("legacy-session");
  });

  it("round-trips a key containing SecureStore-invalid characters", async () => {
    const store = new LargeSecureStore();
    // Supabase hands the adapter keys like this; the ":" would throw natively.
    const key = "lock:sb-mosozzwqubqrbarrpijn-auth-token";

    await store.setItem(key, "session-value");
    await expect(store.getItem(key)).resolves.toBe("session-value");
  });

  it("clears an unreadable encrypted session", async () => {
    mockAsyncValues.set("session", "not-json");
    const store = new LargeSecureStore();

    await expect(store.getItem("session")).resolves.toBeNull();
    expect(mockAsyncValues.has("session")).toBe(false);
  });
});
