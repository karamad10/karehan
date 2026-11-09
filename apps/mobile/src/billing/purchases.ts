import { Platform } from "react-native";

/**
 * Whether this build may sell plans and credits (Stripe checkout).
 *
 * Off on iOS: App Store guideline 3.1.1 requires Apple's In-App Purchase for
 * anything that unlocks features inside the app, and outside the US storefront
 * the app may not point to another way to pay either. Off on Android for the
 * same reason (Google Play's payments policy expects Play Billing). So in the
 * app every employer sees their current plan and allowances, but no prices, no
 * buy or upgrade buttons and no "See plans" prompts. The website sells.
 *
 * Set EXPO_PUBLIC_IOS_PURCHASES=1 or EXPO_PUBLIC_ANDROID_PURCHASES=1 (EAS env)
 * to turn it back on, e.g. once plans are sold through the store's own billing.
 * Read at build time.
 */
export function inAppPurchases(): boolean {
  if (Platform.OS === "ios") return process.env.EXPO_PUBLIC_IOS_PURCHASES === "1";
  return process.env.EXPO_PUBLIC_ANDROID_PURCHASES === "1";
}
