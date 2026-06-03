import { createClient } from "@supabase/supabase-js";
import { createSupabaseClient, type CreateClientOptions } from "../supabase";

jest.mock("@supabase/supabase-js", () => ({
  createClient: jest.fn(() => ({ mocked: "client" })),
}));

const mockCreateClient = jest.mocked(createClient);

describe("createSupabaseClient", () => {
  beforeEach(() => {
    mockCreateClient.mockClear();
  });

  it("creates a typed Supabase client with auth defaults", () => {
    const storage: CreateClientOptions["storage"] = {
      getItem: jest.fn(),
      setItem: jest.fn(),
      removeItem: jest.fn(),
    };

    const client = createSupabaseClient({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
      storage,
    });

    expect(client).toEqual({ mocked: "client" });
    expect(mockCreateClient).toHaveBeenCalledWith("https://example.supabase.co", "anon-key", {
      auth: {
        storage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    });
  });

  it("passes an undefined storage adapter when none is provided", () => {
    createSupabaseClient({ url: "https://example.supabase.co", anonKey: "anon-key" });

    expect(mockCreateClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "anon-key",
      expect.objectContaining({
        auth: expect.objectContaining({ storage: undefined }),
      })
    );
  });
});
