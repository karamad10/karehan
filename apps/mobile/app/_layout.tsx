import { useEffect } from "react";
import { Slot, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import * as Sentry from "@sentry/react-native";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { I18nProvider } from "../src/i18n/I18nProvider";
import { AuthProvider } from "../src/auth/AuthProvider";
import { useAuth } from "../src/auth/useAuth";
import { usePushRegistration } from "../src/notifications/usePushRegistration";
import { routeForStatus } from "../src/lib/routeForStatus";
import { fontMap } from "../src/theme/fonts";
import { AppLoadingScreen } from "../src/ui/AppLoadingScreen";

Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !__DEV__ && Boolean(process.env.EXPO_PUBLIC_SENTRY_DSN),
  sendDefaultPii: false,
  tracesSampleRate: 0.2,
});

const queryClient = new QueryClient();

function Guard() {
  const { status, role, onboardingCompleted, userId } = useAuth();
  usePushRegistration(userId);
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
  return <Slot />;
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts(fontMap);
  if (!fontsLoaded) return <AppLoadingScreen />;

  return (
    <KeyboardProvider>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          {/* I18n wraps Theme: the resolved theme carries the font family set,
              which must be the Arabic-capable one when the language is Arabic. */}
          <I18nProvider>
            <ThemeProvider>
              <AuthProvider>
                <Guard />
              </AuthProvider>
            </ThemeProvider>
          </I18nProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </KeyboardProvider>
  );
}
