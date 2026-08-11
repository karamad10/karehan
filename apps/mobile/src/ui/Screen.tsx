import { type ReactNode } from "react";
import { Keyboard, KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { PremiumBackground } from "./PremiumBackground";

// Global keyboard-avoidance lives here so every form screen behaves the same
// (audit #2/#15). Two paths:
//  • scroll: a keyboard-aware ScrollView. iOS uses automaticallyAdjustKeyboard-
//    Insets (insets the scroll AND keeps the focused field visible); Android
//    relies on the manifest's adjustResize. Extra bottom padding guarantees the
//    focused field and the primary button can always scroll clear of the
//    keyboard. keyboardShouldPersistTaps + keyboardDismissMode let a tap or drag
//    dismiss it.
//  • non-scroll: KeyboardAvoidingView (iOS) + tap-outside-to-dismiss.
// Screens that host their own scroll/virtualized content (PDF viewer, FlatList)
// leave `scroll` off (the default).
export function Screen({ children, scroll = false }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  return (
    // The premium spec background is the root; content layers on top of it.
    <PremiumBackground>
      <SafeAreaView style={{ flex: 1, backgroundColor: "transparent" }}>
        {/* RTL layout is handled per-row via flexDirection "row-reverse"; setting a
            Yoga `direction` here would double-flip those rows back to LTR. */}
        {scroll ? (
          <ScrollView
            style={{ flex: 1, backgroundColor: "transparent" }}
            contentContainerStyle={{
              padding: t.spacing.md,
              gap: t.spacing.md,
              flexGrow: 1,
              // Clearance so the last field + primary button scroll above the
              // keyboard rather than sitting under it.
              paddingBottom: t.spacing.xl * 2,
            }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            automaticallyAdjustKeyboardInsets
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
          >
            {/* Tap empty space to dismiss the keyboard on non-scroll forms. */}
            <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
              <View style={{ flex: 1, padding: t.spacing.md, gap: t.spacing.md }}>{children}</View>
            </Pressable>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </PremiumBackground>
  );
}
