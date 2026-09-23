import * as SecureStore from "expo-secure-store";

const PENDING_VERIFICATION_KEY = "talentsouq.pending-verification-email";

/**
 * The address a sign-up is waiting on.
 *
 * Supabase returns no session when email confirmation is required, so without
 * this the app fell straight back to "signedOut" after sign-up and the root
 * guard sent the user to the role picker. The verify screen — and with it the
 * "Resend code" button — was only ever reachable by opening the emailed link on
 * the device, which is why verification "sometimes was there, sometimes not".
 *
 * Persisted rather than held in state so closing the app between receiving the
 * email and entering the code does not strand the user either.
 */
export async function savePendingVerification(email?: string | null) {
  if (email) await SecureStore.setItemAsync(PENDING_VERIFICATION_KEY, email);
  else await SecureStore.deleteItemAsync(PENDING_VERIFICATION_KEY);
}

export async function loadPendingVerification(): Promise<string | null> {
  return SecureStore.getItemAsync(PENDING_VERIFICATION_KEY);
}

export async function clearPendingVerification() {
  await SecureStore.deleteItemAsync(PENDING_VERIFICATION_KEY);
}
