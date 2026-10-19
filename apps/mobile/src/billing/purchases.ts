import { Platform } from "react-native";

/**
 * Whether this build may sell plans and credits (Stripe checkout).
 *
 * Off on iOS: App Store guideline 3.1.1 requires Apple's In-App Purchase for
 * anything that unlocks features inside the app, and outside the US storefront
 * the app may not point to another way to pay either. So on iPhone every
 * employer sees their current plan and allowances, but no prices, no buy or
 * upgrade buttons and no "See plans" prompts. Android and the website sell as
 * before.
 *
 * Set EXPO_PUBLIC_IOS_PURCHASES=1 (EAS env) to turn it back on, e.g. once plans
 * are sold through In-App Purchase. Read at build time.
 */
export function inAppPurchases(): boolean {
  if (Platform.OS !== "ios") return true;
  return process.env.EXPO_PUBLIC_IOS_PURCHASES === "1";
}
