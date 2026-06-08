import { authParamsFromUrl, isRecoveryLink } from "../authLinking";

it("parses recovery tokens from a URL fragment", () => {
  const params = authParamsFromUrl("karehan://set-new-password#access_token=abc&refresh_token=def&type=recovery");

  expect(params.accessToken).toBe("abc");
  expect(params.refreshToken).toBe("def");
  expect(params.type).toBe("recovery");
  expect(isRecoveryLink(params)).toBe(true);
});

it("parses PKCE auth codes from query params", () => {
  const params = authParamsFromUrl("karehan://set-new-password?code=one-time-code&type=recovery");

  expect(params.code).toBe("one-time-code");
  expect(params.type).toBe("recovery");
});

it("keeps query and fragment params together", () => {
  const params = authParamsFromUrl("karehan://callback?code=oauth-code#type=signup");

  expect(params.code).toBe("oauth-code");
  expect(params.type).toBe("signup");
  expect(isRecoveryLink(params)).toBe(false);
});
