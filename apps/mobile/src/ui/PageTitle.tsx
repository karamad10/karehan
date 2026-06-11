import { type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display } from "./Text";

/**
 * In-page screen title. Tab roots hide the native header and render this
 * instead, so the title and actions (bell, etc.) share one aligned row.
 */
export function PageTitle({ title, right }: { title: string; right?: ReactNode }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: t.spacing.sm,
        minHeight: 44,
      }}
    >
      <Display style={{ fontSize: t.font.size.display, letterSpacing: -0.5, flex: 1 }}>
        {title}
      </Display>
      {right}
    </View>
  );
}
