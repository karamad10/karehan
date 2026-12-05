import { View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";
import { Wordmark } from "./Wordmark";

const TS_MARK_LIGHT = require("../../assets/images/ts-mark.png");
/** The mark in Refresh's forest green (design experiment). */
const TS_MARK_FOREST = require("../../assets/images/ts-mark-forest.png");
const TS_MARK_DARK = require("../../assets/images/ts-mark-ondark.png");

/**
 * Auth header: TalentSouq brand lockup (TS mark + wordmark + "by Triovate")
 * over an eyebrow kicker, large title, and subtitle. The app name and the
 * signature stay Latin (raw); eyebrow/title/subtitle are translatable.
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
    <View style={{ gap: t.spacing.sm }}>
      <View style={{ flexDirection: rowDir, alignItems: "center", gap: t.spacing.ms, marginBottom: t.spacing.sm }}>
        <Image
          source={t.mode === "dark" ? TS_MARK_DARK : t.design === "refresh" ? TS_MARK_FOREST : TS_MARK_LIGHT}
          contentFit="contain"
          style={{ width: 40, height: 40 }}
          accessibilityIgnoresInvertColors
        />
        <View style={{ alignItems: i18n.isRTL ? "flex-end" : "flex-start" }}>
          <Wordmark size={t.font.size.lg} style={{ lineHeight: t.font.line.lg, letterSpacing: t.font.tracking.lg }} />
          {/* The parent-brand signature on every auth screen (report RPT-2026-014 §7). */}
          <Text raw style={{ fontSize: t.font.size.micro, lineHeight: t.font.line.micro, color: t.color.muted }}>
            by Triovate
          </Text>
        </View>
      </View>
      {/* Sentence case, not ALL-CAPS with 1.4 tracking: the old treatment was
          shouting, and `.toUpperCase()` is a no-op in Arabic while the tracking
          breaks cursive joining. */}
      {eyebrow ? (
        <Text
          raw
          style={{
            fontFamily: t.font.family.uiBold,
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            color: t.color.primary,
            textAlign: align,
          }}
        >
          {i18n.t(eyebrow)}
        </Text>
      ) : null}
      <Display style={{ textAlign: align }}>{title}</Display>
      {subtitle ? (
        <Text
          style={{
            color: t.color.muted,
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
            textAlign: align,
          }}
        >
          {subtitle}
        </Text>
      ) : null}
    </View>
  );
}

/** "or continue with" hairline divider for the auth screens. */
export function AuthDivider({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.md }}>
      <View style={{ flex: 1, height: 1, backgroundColor: t.color.line }} />
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{label}</Text>
      <View style={{ flex: 1, height: 1, backgroundColor: t.color.line }} />
    </View>
  );
}
