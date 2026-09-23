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
  //
  // Every link has to be BOTH callable and further-gettable, in any order and to
  // any depth: the app writes `FadeInDown.springify().mass(0.5).damping(16)` and
  // also bare `FadeIn.duration(400)`. The previous version returned a plain
  // object from the proxy, so `FadeInDown.springify` was an object rather than a
  // function and calling it threw — which meant no test could render anything
  // wrapped in <Appear>, i.e. most of the app's cards.
  //
  // The well-known keys below are excluded so the proxy is not mistaken for a
  // promise or a React element by anything that inspects it.
  const PASSTHROUGH = new Set(["then", "$$typeof", "toJSON", "asymmetricMatch", "nodeType"]);
  const chainable = (): any => {
    const proxy: any = new Proxy(function () {}, {
      get: (_target, prop) => (typeof prop === "symbol" || PASSTHROUGH.has(prop as string) ? undefined : proxy),
      apply: () => proxy,
    });
    return proxy;
  };
  const animation = chainable();
  const createAnimatedComponent = (C: unknown) => C;

  // Drop the animation-only props rather than forwarding them to a host view,
  // which would warn on every render.
  const stripAnimationProps = (Component: any) => {
    const Wrapped = ({ entering, exiting, layout, itemLayoutAnimation, ...rest }: any) =>
      React.createElement(Component, rest);
    Wrapped.displayName = `Animated(${Component?.displayName ?? Component?.name ?? "Component"})`;
    return Wrapped;
  };

  const Animated = {
    View: stripAnimationProps(RN.View),
    ScrollView: stripAnimationProps(RN.ScrollView),
    Text: stripAnimationProps(RN.Text),
    Image: stripAnimationProps(RN.Image),
    FlatList: stripAnimationProps(RN.FlatList),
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
// react-native-safe-area-context reads its insets from a native-backed provider
// that screen tests do not render, and `useSafeAreaInsets()` THROWS rather than
// falling back — so any screen containing a <SafeAreaView>, a <Sheet> or a
// <SearchSelectModal> failed at render with "No safe area value available",
// nowhere near the component that asked for it. Two screens had already grown
// conditional-mount workarounds to dodge it.
//
// Zero insets are the right answer for a test: layout maths stays exact and
// nothing has to know it is under test.
jest.mock("react-native-safe-area-context", () => {
  const React = require("react");
  const RN = require("react-native");
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: { children: ReactNode }) => children,
    SafeAreaConsumer: ({ children }: { children: (i: typeof insets) => ReactNode }) => children(insets),
    SafeAreaView: React.forwardRef(({ edges, ...props }: any, ref: Ref<unknown>) =>
      React.createElement(RN.View, { ...props, ref }),
    ),
    SafeAreaInsetsContext: React.createContext(insets),
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

import type { ReactNode, Ref } from "react";
