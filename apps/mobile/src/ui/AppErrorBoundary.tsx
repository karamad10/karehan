import { Component, useContext, type ErrorInfo, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from "react-native";
import * as Sentry from "@sentry/react-native";
import { themes } from "../theme/tokens";
import { I18nContext } from "../i18n/I18nProvider";

/**
 * The app's last line of defence against a white screen.
 *
 * In a release build there is no red box: an exception thrown while rendering
 * unmounts the entire React tree and leaves the user staring at a blank page
 * with no way back other than force-quitting. Every such crash used to end
 * there. This catches it, reports it, and offers a way out.
 *
 * Deliberately provider-independent — no theme or query context — exactly
 * like `AppLoadingScreen`. It has to be able to render when the thing that
 * crashed *is* one of those providers, so it reads the palette objects directly.
 * Its strings go through `I18nContext` read with `useContext`, which falls back
 * to the English default when the provider itself is what failed.
 */

type Props = {
  children?: ReactNode;
  /** Shown above the message. Defaults to a generic apology. */
  title?: string;
  /**
   * Called when the user taps "Try again", after the boundary has cleared its
   * own error state. Expo Router passes its own `retry` here.
   */
  onRetry?: () => void;
  /** Extra tag on the Sentry report, e.g. "root" or "seeker". */
  scope?: string;
};

type State = { error: Error | null };

export class AppErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    Sentry.captureException(error, {
      tags: { boundary: this.props.scope ?? "app" },
      extra: { componentStack: info.componentStack },
    });
    // Release builds strip the red box, so without this a crash leaves no trace
    // in `adb logcat` / the device console either.
    console.error("[AppErrorBoundary]", error, info.componentStack);
  }

  retry = () => {
    this.setState({ error: null });
    this.props.onRetry?.();
  };

  render() {
    if (!this.state.error) return this.props.children ?? null;
    return (
      <ErrorFallback
        title={this.props.title ?? "Something went wrong"}
        error={this.state.error}
        onRetry={this.retry}
      />
    );
  }
}

/**
 * The visible half, split out so the "couldn't load your profile" case in
 * RootLayout can reuse it without throwing an error to get here.
 */
export function ErrorFallback({
  title,
  message,
  error,
  onRetry,
  retryLabel = "Try again",
}: {
  title: string;
  message?: string;
  error?: Error | null;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const isDark = useColorScheme() === "dark";
  const c = (isDark ? themes.dark : themes.light).color;
  const { t, isRTL } = useContext(I18nContext);
  const body = t(
    message ?? "The app hit an unexpected problem on this screen. Your data is safe — tap below to reload.",
  );
  return (
    <View style={[styles.root, { backgroundColor: c.paper }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: c.ink, writingDirection: isRTL ? "rtl" : "ltr" }]}>{t(title)}</Text>
        <Text style={[styles.body, { color: c.muted, writingDirection: isRTL ? "rtl" : "ltr" }]}>{body}</Text>
        {onRetry ? (
          <Pressable
            accessibilityRole="button"
            onPress={onRetry}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: c.primary, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.buttonLabel, { color: c.onPrimary }]}>{t(retryLabel)}</Text>
          </Pressable>
        ) : null}
        {__DEV__ && error ? (
          <Text style={[styles.detail, { color: c.danger }]} selectable>
            {error.message}
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  title: { fontSize: 20, fontWeight: "700", textAlign: "center" },
  body: { fontSize: 15, lineHeight: 22, textAlign: "center", maxWidth: 320 },
  button: { marginTop: 12, paddingVertical: 14, paddingHorizontal: 28, borderRadius: 10, minWidth: 180 },
  buttonLabel: { fontSize: 15, fontWeight: "700", textAlign: "center" },
  detail: { marginTop: 20, fontSize: 12, lineHeight: 18, textAlign: "center" },
});
