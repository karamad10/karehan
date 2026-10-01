import { useEffect, useState } from "react";
import { Animated, Easing, View, AccessibilityInfo } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import {
  creditFraction, creditLabel, creditPeriodLabelOf, creditTone, creditsRemaining, isUnlimited,
  type CreditBalance, type CreditTone,
} from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Instrument dial for one credit balance (spec Section 8).
 *
 * The spec calls for "animated SVG arcs" replacing flat progress bars so the
 * module reads as instrumentation. This is a 270° open dial (gap at the bottom,
 * like a gauge face) rather than a closed ring, which is what distinguishes it
 * from `CompletenessRing`.
 *
 * Colour comes from `creditTone()` -> a semantic theme token, not the spec's
 * literal gold/emerald/purple/blue, so the dial stays legible in dark mode and
 * in both role themes.
 */
const SWEEP = 270; // degrees of travel; the remaining 90° is the open bottom gap

export function CreditGauge({ balance, size = 108 }: { balance: CreditBalance; size?: number }) {
  const t = useTheme();
  const i18n = useI18n();

  const tone: CreditTone = creditTone(balance.credit_type);
  const stroke = t.color[tone];
  const fraction = creditFraction(balance);
  const remaining = creditsRemaining(balance);

  const strokeWidth = Math.max(7, Math.round(size * 0.085));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const arcLength = circumference * (SWEEP / 360);

  // Animate the arc from empty on mount / whenever the balance moves.
  // Lazy state rather than a ref: the value is read during render (interpolate),
  // which is exactly what `react-hooks/refs` forbids for refs.
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (cancelled) return;
      if (reduceMotion) { progress.setValue(fraction); return; }
      Animated.timing(progress, {
        toValue: fraction,
        duration: 900,
        easing: Easing.out(Easing.cubic),
        // strokeDashoffset is not a transform/opacity, so this cannot run on
        // the native driver.
        useNativeDriver: false,
      }).start();
    });
    return () => { cancelled = true; };
  }, [fraction, progress]);

  const dashoffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [arcLength, 0],
  });

  const label = i18n.t(creditLabel(balance.credit_type));
  // Premium's CV search and summaries carry a null total. The arc stays empty
  // (creditFraction returns 0), so the dial reads as headroom rather than as a
  // balance about to run out.
  const unlimited = isUnlimited(balance);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        unlimited
          ? `${label}: ${i18n.t("{used} used, unlimited", { used: balance.used })}`
          : `${label}: ${i18n.t("{used} of {total} used", { used: balance.used, total: balance.total ?? 0 })}`
      }
      style={{ alignItems: "center", width: size }}
    >
      <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
        <Svg width={size} height={size}>
          {/* Rotate so the 90° gap sits centred at the bottom of the dial. */}
          <G rotation={135} origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2} cy={size / 2} r={r}
              stroke={t.color.surface2}
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeLinecap="round"
              fill="none"
            />
            <AnimatedCircle
              cx={size / 2} cy={size / 2} r={r}
              stroke={stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={`${arcLength} ${circumference}`}
              strokeDashoffset={dashoffset}
              strokeLinecap="round"
              fill="none"
            />
          </G>
        </Svg>
        <View style={{ position: "absolute", alignItems: "center" }}>
          <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: t.color.ink }}>
            {balance.used}
          </Text>
          <Text raw style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.muted, fontFamily: t.font.family.ui }}>
            {unlimited ? "/ ∞" : `/ ${balance.total}`}
          </Text>
        </View>
      </View>
      <Text
        raw
        numberOfLines={2}
        style={{
          marginTop: t.spacing.sm, textAlign: "center",
          fontSize: t.font.size.micro, lineHeight: t.font.line.micro,
          color: t.color.ink, fontFamily: t.font.family.uiBold,
        }}
      >
        {label}
      </Text>
      {/* The cadence belongs on the dial. CV search resets monthly while CV
          views run for the whole 12-month term — without this the two read as
          the same kind of number and one screen-level "Resets on…" line was
          wrong for half of them. */}
      <Text raw style={{ textAlign: "center", fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.subtle }}>
        {`${unlimited ? i18n.t("Unlimited") : i18n.t("{count} left", { count: remaining })} · ${i18n.t(creditPeriodLabelOf(balance))}`}
      </Text>
    </View>
  );
}
