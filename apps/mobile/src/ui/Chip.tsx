import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
import { tapSelection } from "../lib/haptics";
export function Chip({
  label,
  onRemove,
  selected = true,
  onPress,
}: {
  label: string;
  onRemove?: () => void;
  /** Selected chips wear the brand tint; unselected sit flat on the surface */
  selected?: boolean;
  onPress?: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const fg = selected ? t.color.primaryDeep : t.color.muted;
  const body = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: selected ? t.color.primaryTint : t.color.surface,
        borderColor: selected ? t.color.primaryTint : t.color.line,
        borderWidth: 1,
        paddingVertical: 6,
        paddingHorizontal: 12,
        borderRadius: t.radius.pill,
      }}
    >
      <Text raw style={{ color: fg, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{label}</Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t("Remove {label}", { label })}
          onPress={onRemove}
        >
          <Text raw style={{ color: fg, fontSize: 12 }}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={() => { tapSelection(); onPress(); }}>
        {body}
      </Pressable>
    );
  }
  return body;
}
