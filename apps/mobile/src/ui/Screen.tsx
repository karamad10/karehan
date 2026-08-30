import { type ReactNode } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { KeyboardFormScrollView } from "./KeyboardFormScrollView";

// Global keyboard handling lives here so every form screen behaves the same.
// Scroll forms track the focused native input on both platforms; non-scroll
// screens still resize safely and dismiss when the user taps empty space.
//
// The background used to be a full-bleed 1.16 MB skyline photograph, decoded
// behind body copy on 21 screens. It was also one of two incompatible shells —
// four screens flipped between this and <TabScreen> as data loaded, swapping
// the entire background mid-render. Both now render the same flat paper.
export function Screen({ children, scroll = false }: { children: ReactNode; scroll?: boolean }) {
  const t = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: t.color.paper }}>
      {/* RTL layout is handled per-row via flexDirection "row-reverse"; setting a
          Yoga `direction` here would double-flip those rows back to LTR. */}
      {scroll ? (
        <KeyboardFormScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
            padding: t.screenPadding,
            gap: t.spacing.md,
            flexGrow: 1,
            // Clearance so the last field + primary button scroll above the
            // keyboard rather than sitting under it.
            paddingBottom: t.spacing.xxl * 2,
          }}
        >
          {children}
        </KeyboardFormScrollView>
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
          {/* Tap empty space to dismiss the keyboard on non-scroll forms. */}
          <Pressable style={{ flex: 1 }} onPress={Keyboard.dismiss} accessible={false}>
            <View style={{ flex: 1, padding: t.screenPadding, gap: t.spacing.md }}>{children}</View>
          </Pressable>
        </KeyboardAvoidingView>
      )}
    </SafeAreaView>
  );
}
