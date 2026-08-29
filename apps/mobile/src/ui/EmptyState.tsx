import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/**
 * Centred placeholder for empty lists.
 *
 * The medallion was `accentTint` with an `accent` glyph, so every empty list in
 * the app wore the Premium/Featured orange — which is exactly the colour that
 * is supposed to mean "paid feature" and nothing else. Now neutral.
 */
export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", gap: t.spacing.ms, paddingVertical: t.spacing.xl }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: t.radius.lg,
          backgroundColor: t.color.surface2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={24} color={t.color.muted} />
      </View>
      <Text
        style={{
          fontFamily: t.font.family.uiBold,
          fontSize: t.font.size.title,
          lineHeight: t.font.line.title,
          textAlign: "center",
        }}
      >
        {title}
      </Text>
      {body ? (
        <Text
          style={{
            color: t.color.muted,
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            textAlign: "center",
            maxWidth: 280,
          }}
        >
          {body}
        </Text>
      ) : null}
    </View>
  );
}
