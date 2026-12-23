import { useCallback, useEffect } from "react";
import { Alert, View } from "react-native";
import { Slot, useRouter, useSegments, type ErrorBoundaryProps } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as SplashScreen from "expo-splash-screen";
import * as Sentry from "@sentry/react-native";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { I18nProvider } from "../src/i18n/I18nProvider";
import { AuthProvider } from "../src/auth/AuthProvider";
import { QueryCacheBoundary } from "../src/auth/QueryCacheBoundary";
import { useAuth } from "../src/auth/useAuth";
import { usePushRegistration } from "../src/notifications/usePushRegistration";
import { PushPrompt } from "../src/notifications/PushPrompt";
import { routeForStatus } from "../src/lib/routeForStatus";
import { fontMap } from "../src/theme/fonts";
import { registerPushedHeaderRight } from "../src/ui/PageTitle";
import { HeaderActions } from "../src/ui/HeaderActions";

import { AppLoadingScreen } from "../src/ui/AppLoadingScreen";
import { AppErrorBoundary, ErrorFallback } from "../src/ui/AppErrorBoundary";
import { usePendingInvite } from "../src/employer/usePendingInvite";
import { useI18n } from "../src/i18n/useI18n";
import { useLanguageSync } from "../src/i18n/useLanguageSync";
import { useStartupUpdate } from "../src/updates/useStartupUpdate";
import { AppStatusGate } from "../src/updates/AppStatusGate";
import { errorText } from "../src/lib/userError";
import { scrubBreadcrumb, scrubReport } from "@talentsouq/shared";

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !__DEV__ && Boolean(process.env.EXPO_PUBLIC_SENTRY_DSN),
  sendDefaultPii: false,
  // No emails, tokens or signed CV links in what we send: packages/shared/src/error-report.ts.
  beforeSend: scrubReport,
  beforeBreadcrumb: scrubBreadcrumb,
  tracesSampleRate: 0.2,
});

/**
 * Without this, the native splash hides on its own default timing — tied to
 * "the JS bundle finished loading", not "React actually painted a frame". On
 * iOS that handoff happens earlier than the first frame is committed, so the
 * user sees the native splash vanish and a blank white view for a beat before
 * fonts/auth resolve and something real is drawn. Android's default timing
 * happens to hide it later, closer to first paint, which is why this only
 * showed up "a lot" on iOS. Keep it up until `onLayoutRootView` below fires.
 */
void SplashScreen.preventAutoHideAsync();

/**
 * Query defaults.
 *
 * There were none: every hook fell back to react-query's `staleTime: 0`, so
 * every screen re-fetched on every mount and every tab switch. Switching tabs
 * kept both screens mounted AND put a network round-trip in front of the
 * transition, which is most of what "changing tabs feels slow" was.
 *
 * 60s is short enough that a returning user sees fresh data and long enough
 * that flipping between tabs is instant. Individual hooks that need something
 * different still override it per query.
 */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      // A failed request retried three times keeps a spinner on screen for
      // several seconds before the error state the user could have acted on.
      retry: 1,
      refetchOnReconnect: true,
      refetchOnMount: false,
    },
  },
});

/** Redeem a pending invite and tell the user what happened. */
function useInviteRedemption() {
  const { outcome, clear } = usePendingInvite();
  const { t } = useI18n();
  useEffect(() => {
    if (outcome.state === "accepted") {
      Alert.alert(t("You've joined the team"), t("You now have access to this company's hiring."));
      clear();
    } else if (outcome.state === "failed") {
      Alert.alert(t("Couldn't accept the invitation"), errorText(outcome.message, t));
      clear();
    }
  }, [outcome, clear, t]);
}

function Guard() {
  const { status, role, onboardingCompleted, userId, retryProfileLoad } = useAuth();
  // Push is explained, then asked for, only once someone is through onboarding
  // and inside the app — never as a system dialog on first launch.
  const push = usePushRegistration(userId, { mayAsk: status === "signedIn" && !!onboardingCompleted });
  // Redeems an organization invitation opened from an email link. Mounted here
  // rather than on a route because the redirect below fires the moment auth
  // resolves and would unmount a dedicated /invite screen first.
  useInviteRedemption();
  const { language } = useI18n();
  useLanguageSync(status === "signedIn" ? userId : null, language);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const target = routeForStatus(status, role, onboardingCompleted);
    if (!target) return; // loading
    const current = "/" + segments.join("/");
    const targetGroup = target.split("/").slice(0, 2).join("/");
    const mustOpenOnboarding = target.endsWith("profile-setup") || target.endsWith("company-setup");
    if ((mustOpenOnboarding && current !== target) || (!mustOpenOnboarding && !current.startsWith(targetGroup))) {
      router.replace(target as never);
    }
  }, [status, role, onboardingCompleted, segments, router]);

  if (status === "loading") return <AppLoadingScreen />;
  // Signed in, but the profile row that decides role and onboarding could not
  // be read after three tries. There is no route to send them to without a
  // role, and the boot spinner would sit there forever, so show the failure and
  // a way to retry it.
  if (status === "profileError") {
    return (
      <ErrorFallback
        title="Couldn't load your account"
        message="We couldn't reach TalentSouq to load your profile. Check your connection and try again."
        onRetry={retryProfileLoad}
      />
    );
  }
  // Maintenance mode and forced update (admin site > Health). Wraps every
  // screen, the login screens included; fails open if the status can't load.
  return (
    <AppStatusGate>
      <Slot />
      <PushPrompt visible={push.needsPrompt} onAccept={push.accept} onDismiss={push.dismiss} />
    </AppStatusGate>
  );
}

/**
 * Expo Router renders this instead of the route when anything in the tree below
 * throws while rendering. Without it a release build shows a blank white screen
 * and offers the user nothing but a force-quit.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  // A throw this early (e.g. from useFonts itself) means RootLayout's own
  // onLayoutRootView never got a chance to fire, which would otherwise leave
  // the native splash stuck on screen forever, hiding this fallback.
  useEffect(() => {
    void SplashScreen.hideAsync();
  }, []);
  return <ErrorFallback title="Something went wrong" error={error} onRetry={retry} />;
}


// Pushed screens show the same header icons as the tabs (see PageTitle).
registerPushedHeaderRight((base) => <HeaderActions messagesTo={`${base}/messages`} notifTo={`${base}/notifications`} />);

export default function RootLayout() {
  const [fontsLoaded] = useFonts(fontMap);
  const updateChecked = useStartupUpdate();

  // Fires once this view has actually been laid out — i.e. a real frame is on
  // screen, whether that's AppLoadingScreen or the full tree below. Only then
  // is it safe to drop the native splash without exposing a blank gap under it.
  const onLayoutRootView = useCallback(() => {
    void SplashScreen.hideAsync();
  }, []);

  if (!fontsLoaded || !updateChecked) {
    return (
      <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
        <AppLoadingScreen />
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
      <AppErrorBoundary scope="root">
        <KeyboardProvider>
          <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
              {/* I18n wraps Theme: the resolved theme carries the font family set,
                  which must be the Arabic-capable one when the language is Arabic. */}
              <I18nProvider fallback={<AppLoadingScreen />}>
                <ThemeProvider>
                  <AuthProvider>
                    {/* Inside AuthProvider (needs the user) and inside
                        QueryClientProvider (needs the cache). */}
                    <QueryCacheBoundary>
                      <Guard />
                    </QueryCacheBoundary>
                  </AuthProvider>
                </ThemeProvider>
              </I18nProvider>
            </QueryClientProvider>
          </SafeAreaProvider>
        </KeyboardProvider>
      </AppErrorBoundary>
    </View>
  );
}
