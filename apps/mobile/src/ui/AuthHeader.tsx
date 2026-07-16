import { View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";

const TS_MARK_LIGHT = require("../../assets/images/ts-mark.png");
const TS_MARK_DARK = require("../../assets/images/ts-mark-ondark.png");

/**
 * Auth header: TalentSouq brand lockup (TS mark + wordmark) over an uppercase
 * eyebrow kicker, large title, and subtitle. The app name stays "TalentSouq"
 * (raw); eyebrow/title/subtitle are translatable.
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
        <Image source={t.mode === "dark" ? TS_MARK_DARK : TS_MARK_LIGHT} contentFit="contain" style={{ width: 40, height: 40 }} />
        <Text raw style={{ fontFamily: t.font.family.display, fontSize: 20, letterSpacing: -0.2, color: t.color.ink }}>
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
