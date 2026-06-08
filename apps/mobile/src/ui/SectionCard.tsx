import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
export function SectionCard({ label, action, onAction, children }: { label: string; action?: string; onAction?: () => void; children: ReactNode }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ backgroundColor: t.color.surface, borderColor: t.color.line, borderWidth: 1, borderRadius: t.radius.lg, padding: t.spacing.md }}>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center", marginBottom: t.spacing.sm }}>
        <Text raw style={{ fontSize: 10, letterSpacing: 1.4, color: t.color.muted, fontFamily: t.font.family.uiBold }}>{i18n.t(label).toUpperCase()}</Text>
        {action ? <Pressable accessibilityRole="button" onPress={onAction}><Text raw style={{ color: t.color.emerald, fontSize: 12, fontFamily: t.font.family.uiBold }}>{i18n.t(action)}</Text></Pressable> : null}
      </View>
      {children}
    </View>
  );
}
