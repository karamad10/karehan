import * as SecureStore from "expo-secure-store";
import type { SignupRole } from "@talentsouq/shared";

const PENDING_OAUTH_ROLE_KEY = "talentsouq.pending-oauth-role";

export async function savePendingOAuthRole(role?: SignupRole) {
  if (role) await SecureStore.setItemAsync(PENDING_OAUTH_ROLE_KEY, role);
  else await SecureStore.deleteItemAsync(PENDING_OAUTH_ROLE_KEY);
}

export async function takePendingOAuthRole(): Promise<SignupRole | undefined> {
  const value = await SecureStore.getItemAsync(PENDING_OAUTH_ROLE_KEY);
  await SecureStore.deleteItemAsync(PENDING_OAUTH_ROLE_KEY);
  return value === "employer" || value === "job_seeker" ? value : undefined;
}
