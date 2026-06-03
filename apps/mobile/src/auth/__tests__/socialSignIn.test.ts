import { oauthProviderFor } from "../socialSignIn";

it("maps buttons to supabase providers", () => {
  expect(oauthProviderFor("google")).toBe("google");
  expect(oauthProviderFor("apple")).toBe("apple");
});
