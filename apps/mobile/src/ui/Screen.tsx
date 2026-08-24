import { type ReactNode } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { KeyboardFormScrollView } from "./KeyboardFormScrollView";
import { PremiumBackground } from "./PremiumBackground";

// Global keyboard handling lives here so every form screen behaves the same.
// Scroll forms track the focused native input on both platforms; non-scroll
// screens still resize safely and dismiss when the user taps empty space.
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
          <KeyboardFormScrollView
            style={{ flex: 1, backgroundColor: "transparent" }}
            contentContainerStyle={{
              padding: t.spacing.md,
              gap: t.spacing.md,
              flexGrow: 1,
              // Clearance so the last field + primary button scroll above the
              // keyboard rather than sitting under it.
              paddingBottom: t.spacing.xl * 2,
            }}
          >
            {children}
          </KeyboardFormScrollView>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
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
