import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
export function FileRow({
  name,
  sub,
  actionLabel,
  onAction,
}: {
  name: string;
  sub?: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 11 }}>
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 11,
          backgroundColor: "#FBEFD8",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Text style={{ color: t.color.ochre, fontSize: 17 }}>▤</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 13, fontFamily: t.font.family.uiBold }}>
          {name}
        </Text>
        {sub ? (
          <Text style={{ fontSize: 11, color: t.color.muted }}>{sub}</Text>
        ) : null}
      </View>
      <Pressable accessibilityRole="button" onPress={onAction}>
        <Text
          style={{
            color: t.color.emerald,
            fontSize: 11.5,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}
