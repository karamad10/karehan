import { Pressable, ActivityIndicator } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accent?: "seeker" | "employer" | "danger";
};

export function Button({
  label,
  onPress,
  disabled,
  loading,
  accent = "seeker",
}: Props) {
  const t = useTheme();
  const bg = disabled ? t.color.border : t.color[accent];
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={{
        backgroundColor: bg,
        padding: t.spacing.md,
        borderRadius: t.radius.md,
        alignItems: "center",
      }}
    >
      {loading ? (
        <ActivityIndicator color="#fff" />
      ) : (
        <Text style={{ color: "#fff", fontWeight: "700" }}>{label}</Text>
      )}
    </Pressable>
  );
}
