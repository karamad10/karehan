import { type ReactNode } from "react";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";

export function Screen({ children }: { children: ReactNode }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.color.paper }}>
      {/* RTL layout is handled per-row via flexDirection "row-reverse"; setting a
          Yoga `direction` here would double-flip those rows back to LTR. */}
      <View style={{ flex: 1, padding: t.spacing.md, gap: t.spacing.md }}>{children}</View>
    </SafeAreaView>
  );
}
