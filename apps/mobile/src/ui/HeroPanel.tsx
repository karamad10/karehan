import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

/**
 * The brand-filled identity panel shared by the profile hero and the home hero.
 *
 * Everything on it derives from `onPrimary` — full strength for primary text,
 * reduced OPACITY for secondary text and decorative fills. That matters: the
 * profile hero used to mix the `onPrimary` token with six hardcoded
 * `rgba(255,255,255,…)` values, which is correct in light mode and wrong in
 * dark, where `onPrimary` is the near-black `#04211E`. The name rendered dark
 * while the subtitle beside it rendered white. Deriving from the token instead
 * of hardcoding white makes it correct in both themes by construction.
 */

/** Secondary text on the hero: the token, dimmed. Never a hardcoded white. */
export const HERO_DIM = 0.86;
/** Decorative fills (dividers, chips) — visible, not readable. */
export const HERO_VEIL = 0.18;

export function HeroPanel({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <View
      style={{
        backgroundColor: t.color.primary,
        borderRadius: t.radius.lg,
        padding: t.spacing.lg,
        gap: t.spacing.md,
      }}
    >
      {children}
    </View>
  );
}

/** Full-bleed hairline inside a hero. */
export function HeroDivider() {
  const t = useTheme();
  return <View style={{ height: 1, backgroundColor: t.color.onPrimary, opacity: HERO_VEIL }} />;
}

/** A pill on the hero surface (role label, status). */
export function HeroChip({ label }: { label: string }) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  return (
    <View style={{ alignSelf: isRTL ? "flex-end" : "flex-start" }}>
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: t.color.onPrimary,
          opacity: HERO_VEIL,
          borderRadius: t.radius.pill,
        }}
      />
      <Text
        raw
        numberOfLines={1}
        style={{
          color: t.color.onPrimary,
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
          fontFamily: t.font.family.uiBold,
          paddingVertical: t.spacing.xs,
          paddingHorizontal: t.spacing.ms,
        }}
      >
        {tr(label)}
      </Text>
    </View>
  );
}

/** One number + caption in a hero's stat row. */
export function HeroStat({
  value,
  label,
  onPress,
}: {
  value: number | string;
  label: string;
  onPress?: () => void;
}) {
  const t = useTheme();
  const { t: tr } = useI18n();
  const body = (
    <>
      <Text
        raw
        style={{
          fontFamily: t.font.family.display,
          fontSize: t.font.size.lg,
          lineHeight: t.font.line.lg,
          color: t.color.onPrimary,
        }}
      >
        {String(value)}
      </Text>
      <Text
        raw
        numberOfLines={1}
        style={{
          color: t.color.onPrimary,
          opacity: HERO_DIM,
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
        }}
      >
        {tr(label)}
      </Text>
    </>
  );
  if (!onPress) return <View style={{ alignItems: "center", minWidth: 64 }}>{body}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tr(label)}: ${value}`}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: "center",
        minWidth: 64,
        minHeight: 44,
        justifyContent: "center",
        opacity: pressed ? 0.6 : 1,
      })}
    >
      {body}
    </Pressable>
  );
}

/** The row that holds HeroStats, with an optional trailing slot. */
export function HeroStatRow({ children, trailing }: { children: ReactNode; trailing?: ReactNode }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View
      style={{
        flexDirection: isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: t.spacing.lg,
      }}
    >
      {children}
      {trailing ? <View style={{ flex: 1, alignItems: isRTL ? "flex-start" : "flex-end" }}>{trailing}</View> : null}
    </View>
  );
}
