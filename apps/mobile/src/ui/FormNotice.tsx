import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon } from "./Icon";
import { Text } from "./Text";

type Props = {
  title: string;
  message: string;
  tone?: "success" | "info";
};

/** Accessible inline feedback that keeps form context and entered values visible. */
export function FormNotice({ title, message, tone = "success" }: Props) {
  const t = useTheme();
  const color = tone === "success" ? t.color.successDeep : t.color.primaryDeep;
  const backgroundColor = tone === "success" ? t.color.successTint : t.color.primaryTint;

  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: "row",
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
        <Icon name={tone === "success" ? "verified" : "info"} size={20} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <Text raw style={{ color, fontFamily: t.font.family.uiBold, fontSize: t.font.size.body, lineHeight: t.font.line.body }}>
          {title}
        </Text>
        <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
          {message}
        </Text>
      </View>
    </View>
  );
}
