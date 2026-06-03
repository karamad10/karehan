import { createSupabaseMock } from "../supabase";

describe("mobile Supabase test helpers", () => {
  it("creates auth mocks with successful defaults", async () => {
    const supabase = createSupabaseMock();

    await expect(supabase.auth.getSession()).resolves.toEqual({
      data: { session: null },
      error: null,
    });
    await expect(supabase.auth.signOut()).resolves.toEqual({ error: null });
  });

  it("creates a chainable table query mock", async () => {
    const supabase = createSupabaseMock();

    await expect(supabase.from("profiles").select("role").eq("id", "user-1").single()).resolves.toEqual({
      data: null,
      error: null,
    });
    expect(supabase.from).toHaveBeenCalledWith("profiles");
    expect(supabase.queryBuilder.select).toHaveBeenCalledWith("role");
    expect(supabase.queryBuilder.eq).toHaveBeenCalledWith("id", "user-1");
  });
});
