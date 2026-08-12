import { forwardRef } from "react";
import { Platform } from "react-native";
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewProps,
  type KeyboardAwareScrollViewRef,
} from "react-native-keyboard-controller";
import { useTheme } from "../theme/useTheme";

/**
 * The single vertical scroll container for screens that contain text inputs.
 * It tracks the focused native input and scrolls it above the keyboard on both
 * platforms. Keeping these defaults here prevents individual forms from
 * regressing to platform-specific padding and resize workarounds.
 */
export const KeyboardFormScrollView = forwardRef<KeyboardAwareScrollViewRef, KeyboardAwareScrollViewProps>(
  function KeyboardFormScrollView(
    {
      bottomOffset,
      contentContainerStyle,
      keyboardDismissMode,
      keyboardShouldPersistTaps = "handled",
      showsVerticalScrollIndicator = false,
      ...props
    },
    ref,
  ) {
    const t = useTheme();

    return (
      <KeyboardAwareScrollView
        ref={ref}
        bottomOffset={bottomOffset ?? t.spacing.md}
        keyboardDismissMode={keyboardDismissMode ?? (Platform.OS === "ios" ? "interactive" : "on-drag")}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        showsVerticalScrollIndicator={showsVerticalScrollIndicator}
        contentContainerStyle={contentContainerStyle}
        {...props}
      />
    );
  },
);
