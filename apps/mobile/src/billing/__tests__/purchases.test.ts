import { Platform } from "react-native";
import { inAppPurchases } from "../purchases";

const setOS = (os: "ios" | "android") => Object.defineProperty(Platform, "OS", { value: os, configurable: true });

afterEach(() => {
  delete process.env.EXPO_PUBLIC_IOS_PURCHASES;
});

it("sells on Android", () => {
  setOS("android");
  expect(inAppPurchases()).toBe(true);
});

it("does not sell on iOS (App Store guideline 3.1.1) unless switched on", () => {
  setOS("ios");
  expect(inAppPurchases()).toBe(false);
  process.env.EXPO_PUBLIC_IOS_PURCHASES = "1";
  expect(inAppPurchases()).toBe(true);
});
