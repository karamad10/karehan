import { type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

/**
 * The shared body of every full-block placeholder: empty list, error, offline.
 *
 * <EmptyState> and <ErrorState> were separate components rendering an identical
 * 56px medallion + title + body, drifting apart in radius, spacing and type.
 * They are now thin wrappers over this, so a placeholder looks the same
 * everywhere and there is one place to change it.
 */
export function StatePlaceholder({
  icon,
  title,
  body,
  tone = "neutral",
  action,
}: {
  icon: IconName;
  title: string;
  body?: string;
  tone?: "neutral" | "danger";
  action?: ReactNode;
}) {
  const t = useTheme();
  const well = tone === "danger" ? t.color.dangerTint : t.color.surface2;
  const glyph = tone === "danger" ? t.color.danger : t.color.muted;
  return (
    <View style={{ alignItems: "center", gap: t.spacing.ms, paddingVertical: t.spacing.xl }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: t.radius.lg,
          backgroundColor: well,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name={icon} size={t.icon.lg} color={glyph} />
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
      {action ? <View style={{ marginTop: t.spacing.xs }}>{action}</View> : null}
    </View>
  );
}
