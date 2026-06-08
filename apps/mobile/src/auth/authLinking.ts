export type AuthLinkParams = {
  accessToken?: string;
  refreshToken?: string;
  code?: string;
  type?: string;
  errorCode?: string;
  errorDescription?: string;
};

function mergeParams(target: URLSearchParams, raw: string) {
  if (!raw) return;
  const params = new URLSearchParams(raw);
  params.forEach((value, key) => target.set(key, value));
}

export function authParamsFromUrl(url: string): AuthLinkParams {
  const params = new URLSearchParams();
  const queryStart = url.indexOf("?");
  const hashStart = url.indexOf("#");

  if (queryStart >= 0) {
    const queryEnd = hashStart >= 0 && hashStart > queryStart ? hashStart : url.length;
    mergeParams(params, url.slice(queryStart + 1, queryEnd));
  }
  if (hashStart >= 0) {
    mergeParams(params, url.slice(hashStart + 1));
  }

  return {
    accessToken: params.get("access_token") ?? undefined,
    refreshToken: params.get("refresh_token") ?? undefined,
    code: params.get("code") ?? undefined,
    type: params.get("type") ?? undefined,
    errorCode: params.get("error_code") ?? params.get("error") ?? undefined,
    errorDescription: params.get("error_description") ?? undefined,
  };
}

export function isRecoveryLink(params: AuthLinkParams) {
  return params.type === "recovery";
}
