import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/** Friendly centered placeholder for empty lists. */
export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", gap: t.spacing.sm, paddingVertical: t.spacing.xl }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: t.color.accentTint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={24} color={t.color.accent} />
      </View>
      <Text style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, textAlign: "center" }}>
        {title}
      </Text>
      {body ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center", maxWidth: 280 }}>
          {body}
        </Text>
      ) : null}
    </View>
  );
}
