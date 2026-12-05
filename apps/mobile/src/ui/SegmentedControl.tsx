import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { useAnimatedStyle, withSpring } from "react-native-reanimated";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

const PAD = 3;
/** Matches the app's press feel: settles fast, no overshoot wobble. */
const SPRING = { mass: 0.5, damping: 18, stiffness: 200 } as const;

export type Segment<T extends string> = { value: T; label: string };

/**
 * A segmented control with a sliding thumb.
 *
 * Used to split long single-column screens into panes instead of asking the
 * user to scroll past everything. The thumb animates on the UI thread, so the
 * switch stays smooth even while the pane below is mounting.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly Segment<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const [trackWidth, setTrackWidth] = useState(0);

  // Refresh: underlined text tabs on a hairline instead of a filled track with
  // a raised thumb, the quieter way a document switches between its parts.
  const refresh = t.design === "refresh";
  const pad = refresh ? 0 : PAD;
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const segmentWidth = trackWidth > 0 ? (trackWidth - pad * 2) / options.length : 0;

  const thumb = useAnimatedStyle(() => ({
    width: segmentWidth,
    // In RTL the first segment is on the right, so the thumb travels the other
    // way. Everything else about the control is direction-agnostic.
    transform: [{ translateX: withSpring((isRTL ? -1 : 1) * index * segmentWidth, SPRING) }],
  }));

  return (
    <View
      onLayout={(e) => setTrackWidth(e.nativeEvent.layout.width)}
      style={{
        flexDirection: isRTL ? "row-reverse" : "row",
        backgroundColor: refresh ? "transparent" : t.color.surface2,
        borderRadius: refresh ? 0 : t.radius.md,
        padding: pad,
        ...(refresh ? { borderBottomWidth: 1, borderBottomColor: t.color.line } : null),
      }}
    >
      {segmentWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            refresh
              ? {
                  // A 2pt underline in the brand colour, sitting on the hairline.
                  position: "absolute",
                  bottom: -1,
                  height: 2,
                  left: isRTL ? undefined : 0,
                  right: isRTL ? 0 : undefined,
                  backgroundColor: t.color.primary,
                }
              : {
                  position: "absolute",
                  top: PAD,
                  bottom: PAD,
                  left: isRTL ? undefined : PAD,
                  right: isRTL ? PAD : undefined,
                  // One step tighter than the track, so the thumb sits concentric
                  // inside it instead of bulging at the corners.
                  borderRadius: t.radius.sm,
                  backgroundColor: t.color.surface,
                  borderWidth: 1,
                  borderColor: t.color.line,
                },
            thumb,
          ]}
        />
      ) : null}
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={tr(option.label)}
            onPress={() => onChange(option.value)}
            style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: selected ? t.color.ink : t.color.muted,
                fontSize: refresh ? t.font.size.body : t.font.size.meta,
                lineHeight: refresh ? t.font.line.body : t.font.line.meta,
                fontFamily: selected ? t.font.family.uiBold : t.font.family.ui,
              }}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
