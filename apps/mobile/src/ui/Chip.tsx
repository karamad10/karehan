import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
export function Chip({
  label,
  onRemove,
  accent = "emerald",
}: {
  label: string;
  onRemove?: () => void;
  accent?: "emerald" | "indigo";
}) {
  const t = useTheme();
  const fg = accent === "indigo" ? t.color.indigoDeep : t.color.emeraldDeep;
  const bg = accent === "indigo" ? t.color.indigoTint : t.color.tint;
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: bg,
        borderColor: t.color.line,
        borderWidth: 1,
        paddingVertical: 5,
        paddingHorizontal: 11,
        borderRadius: t.radius.pill,
      }}
    >
      <Text style={{ color: fg, fontSize: 12 }}>{label}</Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Remove ${label}`}
          onPress={onRemove}
        >
          <Text style={{ color: fg, fontSize: 12 }}>×</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
