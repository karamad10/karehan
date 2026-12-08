import { View } from "react-native";
import { useTheme } from "../theme/useTheme";

/** Width of the orange edge on Refresh buttons (pt). */
export const ACCENT_EDGE = 3;

/**
 * The thin orange bar down the leading edge of a Refresh button.
 *
 * The button clips it (`overflow: "hidden"`), and the button drops its own
 * border on that side, so the bar runs the full height flush with the top and
 * bottom edges instead of sitting inside the outline. `inset` is the button's
 * border width: the bar reaches over it so the two line up exactly.
 * Left/right rather than start/end because the app lays Arabic out by
 * reversing rows, not with native RTL.
 */
export function AccentEdge({ isRTL, inset = 0 }: { isRTL: boolean; inset?: number }) {
  const t = useTheme();
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        top: -inset,
        bottom: -inset,
        [isRTL ? "right" : "left"]: 0,
        width: ACCENT_EDGE,
        backgroundColor: t.color.accent,
      }}
    />
  );
}
