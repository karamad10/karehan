import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon } from "./Icon";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

type Props = {
  title: string;
  message: string;
  /**
   * `warning` is for a thing that did not work but is not the user's mistake —
   * a candidate with no CV file, an allowance that has run out. It replaces the
   * modal alert those used to raise, which covered the very row it was about.
   */
  tone?: "success" | "info" | "warning";
};

/** Accessible inline feedback that keeps form context and entered values visible. */
export function FormNotice({ title, message, tone = "success" }: Props) {
  const t = useTheme();
  const i18n = useI18n();
  const color =
    tone === "success" ? t.color.successDeep
      : tone === "warning" ? t.color.danger
      : t.color.onPrimaryTint;
  const backgroundColor =
    tone === "success" ? t.color.successTint
      : tone === "warning" ? t.color.dangerTint
      : t.color.primaryTint;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "flex-start",
        gap: t.spacing.sm,
        padding: t.spacing.ms,
        borderRadius: t.radius.md,
        borderWidth: 1,
        borderColor: color,
        backgroundColor,
      }}
    >
      <View style={{ paddingTop: 1 }}>
        <Icon name={tone === "success" ? "verified" : "info"} size={t.icon.md} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text raw style={{ color, fontFamily: t.font.family.uiBold, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>
          {i18n.t(title)}
        </Text>
        <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {i18n.t(message)}
        </Text>
      </View>
    </View>
  );
}
