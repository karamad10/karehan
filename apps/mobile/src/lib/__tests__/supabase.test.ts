import * as SecureStore from "expo-secure-store";
import { createSupabaseClient } from "@karehan/shared";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

jest.mock("@karehan/shared", () => ({
  createSupabaseClient: jest.fn(() => ({ mocked: "client" })),
}));

const mockCreateSupabaseClient = jest.mocked(createSupabaseClient);
const mockSecureStore = jest.mocked(SecureStore);

describe("mobile supabase client", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    process.env.EXPO_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = "anon-key";
  });

  it("uses Expo SecureStore as the Supabase auth storage adapter", async () => {
    const { supabase } = await import("../supabase");
    const options = mockCreateSupabaseClient.mock.calls[0][0];

    mockSecureStore.getItemAsync.mockResolvedValueOnce("stored-value");

    await expect(options.storage?.getItem("session")).resolves.toBe("stored-value");
    await options.storage?.setItem("session", "next-value");
    await options.storage?.removeItem("session");

    expect(supabase).toEqual({ mocked: "client" });
    expect(mockCreateSupabaseClient).toHaveBeenCalledWith({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
      storage: expect.any(Object),
    });
    expect(mockSecureStore.getItemAsync).toHaveBeenCalledWith("session");
    expect(mockSecureStore.setItemAsync).toHaveBeenCalledWith("session", "next-value");
    expect(mockSecureStore.deleteItemAsync).toHaveBeenCalledWith("session");
  });
});
