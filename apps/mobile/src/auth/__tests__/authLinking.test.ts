import { authExchangeFor, authParamsFromUrl, isRecoveryLink } from "../authLinking";

it("parses recovery tokens from a URL fragment", () => {
  const params = authParamsFromUrl("talentsouq://set-new-password#access_token=abc&refresh_token=def&type=recovery");

  expect(params.accessToken).toBe("abc");
  expect(params.refreshToken).toBe("def");
  expect(params.type).toBe("recovery");
  expect(isRecoveryLink(params)).toBe(true);
});

it("parses PKCE auth codes from query params", () => {
  const params = authParamsFromUrl("talentsouq://set-new-password?code=one-time-code&type=recovery");

  expect(params.code).toBe("one-time-code");
  expect(params.type).toBe("recovery");
});

it("keeps query and fragment params together", () => {
  const params = authParamsFromUrl("talentsouq://callback?code=oauth-code#type=signup");

  expect(params.code).toBe("oauth-code");
  expect(params.type).toBe("signup");
  expect(isRecoveryLink(params)).toBe(false);
});

it("chooses setSession when both access and refresh tokens are present", () => {
  const exchange = authExchangeFor({ accessToken: "abc", refreshToken: "def" });

  expect(exchange).toEqual({ kind: "session", accessToken: "abc", refreshToken: "def" });
});

it("chooses code exchange when only a code is present", () => {
  const exchange = authExchangeFor({ code: "one-time-code" });

  expect(exchange).toEqual({ kind: "code", code: "one-time-code" });
});

it("chooses code exchange when an access token is present but the refresh token is missing", () => {
  const exchange = authExchangeFor({ accessToken: "abc", code: "one-time-code" });

  expect(exchange).toEqual({ kind: "code", code: "one-time-code" });
});

it("returns 'none' for an access token with no refresh token and no code (never exchanges undefined)", () => {
  const exchange = authExchangeFor({ accessToken: "abc" });

  expect(exchange).toEqual({ kind: "none" });
});

it("returns 'none' when there is nothing to exchange", () => {
  expect(authExchangeFor({})).toEqual({ kind: "none" });
});
