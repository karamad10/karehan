import { type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.color.paper }}>
      <View style={{ flex: 1, padding: t.spacing.lg, gap: t.spacing.md, direction: i18n.isRTL ? "rtl" : "ltr" }}>{children}</View>
    </SafeAreaView>
  );
}
