// @testing-library/react-native v13+ auto-extends jest matchers on import.
// No explicit extend-expect import needed.

// Reanimated 4's worklets have no native runtime under jest, and the library's
// own mock still pulls in the native worklets init. Provide a self-contained
// mock covering exactly the API the app uses (hooks + chainable layout/entry
// animations + Animated.* components), so animated components render in tests.
jest.mock("react-native-reanimated", () => {
  const React = require("react");
  const RN = require("react-native");
  // Chainable no-op animation builder (FadeInDown.springify().delay(…) etc.).
  const builder = () => {
    const b: Record<string, () => unknown> = {};
    const methods = ["springify", "duration", "delay", "mass", "damping", "stiffness", "withInitialValues", "easing", "build"];
    for (const m of methods) b[m] = () => b;
    return b;
  };
  const animation = new Proxy({}, { get: () => builder() });
  const createAnimatedComponent = (C: unknown) => C;
  const Animated = {
    View: RN.View,
    ScrollView: RN.ScrollView,
    Text: RN.Text,
    Image: RN.Image,
    FlatList: RN.FlatList,
    createAnimatedComponent,
  };
  return {
    __esModule: true,
    default: Animated,
    createAnimatedComponent,
    useSharedValue: (v: unknown) => ({ value: v }),
    useAnimatedStyle: (fn: () => unknown) => (typeof fn === "function" ? fn() : {}),
    useDerivedValue: (fn: () => unknown) => ({ value: typeof fn === "function" ? fn() : undefined }),
    withSpring: (v: unknown) => v,
    withTiming: (v: unknown) => v,
    runOnJS: (fn: unknown) => fn,
    // Layout / entering / exiting animations — all chainable builders.
    FadeIn: animation, FadeInDown: animation, FadeInUp: animation,
    FadeOut: animation, FadeOutDown: animation,
    LinearTransition: animation, Layout: animation,
  };
});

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
