import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";

function RoofMark({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M3 10.5 12 3l9 7.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5 9.5V21h14V9.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/**
 * Sage auth header: brand lockup (roof glyph squircle + wordmark) over an
 * uppercase eyebrow kicker, large title, and subtitle. The app name stays
 * "TalentSouq" (raw); eyebrow/title/subtitle are translatable.
 */
export function AuthHeader({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const rowDir = i18n.isRTL ? "row-reverse" : "row";
  const align = i18n.isRTL ? "right" : "left";
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: rowDir, alignItems: "center", gap: 10, marginBottom: t.spacing.sm }}>
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 11,
            backgroundColor: t.color.primary,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <RoofMark color={t.color.onPrimary} />
        </View>
        <Text raw style={{ fontFamily: t.font.family.display, fontSize: 18, letterSpacing: -0.2, color: t.color.ink }}>
          TalentSouq
        </Text>
      </View>
      {eyebrow ? (
        <Text
          raw
          style={{
            fontFamily: t.font.family.display,
            fontSize: 11,
            letterSpacing: 1.4,
            textTransform: "uppercase",
            color: t.color.primary,
            textAlign: align,
          }}
        >
          {i18n.t(eyebrow)}
        </Text>
      ) : null}
      <Display style={{ fontSize: 32, letterSpacing: -0.8, textAlign: align }}>{title}</Display>
      {subtitle ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.md, lineHeight: 22, textAlign: align }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

/** "or continue with" hairline divider for the auth screens. */
export function AuthDivider({ label }: { label: string }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.md }}>
      <View style={{ flex: 1, height: 1, backgroundColor: t.color.line }} />
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.color.line }} />
    </View>
  );
}
