import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon } from "./Icon";
import { Text } from "./Text";

export function Checkbox({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (v: boolean) => void;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: value }}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 6 }}
    >
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: value ? t.color.primary : t.color.line,
          backgroundColor: value ? t.color.primary : "transparent",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {value ? <Icon name="check" size={14} color={t.color.onPrimary} /> : null}
      </View>
      <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{tr(label)}</Text>
    </Pressable>
  );
}
