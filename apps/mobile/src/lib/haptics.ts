import * as Haptics from "expo-haptics";

/**
 * Fire-and-forget haptic taps. Wrapped so unsupported platforms (web,
 * simulators without the engine) fail silently.
 */
export function tapLight() {
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
}

export function tapSelection() {
  Haptics.selectionAsync().catch(() => {});
}

export function tapSuccess() {
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
