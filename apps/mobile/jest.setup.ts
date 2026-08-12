// @testing-library/react-native v13+ auto-extends jest matchers on import.
// No explicit extend-expect import needed.

// Native keyboard-controller bindings only exist in an installed app binary.
// Keep screen tests platform-neutral while preserving the same component tree.
jest.mock("react-native-keyboard-controller", () => {
  const React = require("react");
  const ReactNative = require("react-native");

  return {
    KeyboardProvider: ({ children }: { children: ReactNode }) => children,
    KeyboardAvoidingView: ReactNative.KeyboardAvoidingView,
    KeyboardAwareScrollView: React.forwardRef((props: object, ref: Ref<unknown>) =>
      React.createElement(ReactNative.ScrollView, { ...props, ref }),
    ),
  };
});
import type { ReactNode, Ref } from "react";
