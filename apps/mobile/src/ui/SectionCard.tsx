import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Card } from "./Card";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export function SectionCard({
  label,
  icon,
  action,
  onAction,
  children,
}: {
  label: string;
  icon?: IconName;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <Card>
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: t.spacing.sm,
        }}
      >
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
          {icon ? <Icon name={icon} size={13} color={t.color.muted} /> : null}
          <Text raw style={{ fontSize: 10, letterSpacing: 1.4, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
            {i18n.t(label).toUpperCase()}
          </Text>
        </View>
        {action ? (
          <Pressable accessibilityRole="button" onPress={onAction}>
            <Text raw style={{ color: t.color.primary, fontSize: 12, fontFamily: t.font.family.uiBold }}>
              {i18n.t(action)}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </Card>
  );
}
