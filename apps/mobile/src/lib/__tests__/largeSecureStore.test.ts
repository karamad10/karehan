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

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn((key: string) => Promise.resolve(mockSecureValues.get(key) ?? null)),
  setItemAsync: jest.fn((key: string, value: string) => {
    mockSecureValues.set(key, value);
    return Promise.resolve();
  }),
  deleteItemAsync: jest.fn((key: string) => {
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

  it("clears an unreadable encrypted session", async () => {
    mockAsyncValues.set("session", "not-json");
    const store = new LargeSecureStore();

    await expect(store.getItem("session")).resolves.toBeNull();
    expect(mockAsyncValues.has("session")).toBe(false);
  });
});
