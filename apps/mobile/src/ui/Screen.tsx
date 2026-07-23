import { type ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { PremiumBackground } from "./PremiumBackground";

// `scroll` opts a screen into a keyboard-aware ScrollView so the focused field
// stays visible above the keyboard on tall forms. Screens that host their own
// scroll/virtualized content (PDF viewer, FlatList) leave it off (the default).
export function Screen({ children, scroll = false }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.color.paper }}>
      {/* The premium spec background sits behind all content. */}
      <View style={StyleSheet.absoluteFill}>
        <PremiumBackground />
      </View>
      <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }}>
        {/* RTL layout is handled per-row via flexDirection "row-reverse"; setting a
            Yoga `direction` here would double-flip those rows back to LTR. */}
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          {scroll ? (
            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md, flexGrow: 1 }}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="interactive"
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View style={{ flex: 1, padding: t.spacing.md, gap: t.spacing.md }}>{children}</View>
          )}
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
