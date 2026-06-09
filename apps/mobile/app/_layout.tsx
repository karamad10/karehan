import { useEffect } from "react";
import { Slot, useRouter, useSegments } from "expo-router";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useFonts } from "expo-font";
import { ThemeProvider } from "../src/theme/ThemeProvider";
import { AuthProvider } from "../src/auth/AuthProvider";
import { useAuth } from "../src/auth/useAuth";
import { usePushRegistration } from "../src/notifications/usePushRegistration";
import { routeForStatus } from "../src/lib/routeForStatus";
import { fontMap } from "../src/theme/fonts";
import * as Sentry from "@sentry/react-native";
import { isRunningInExpoGo } from "expo";

// Error monitoring + tracing. Stays disabled until EXPO_PUBLIC_SENTRY_DSN is set,
// so it's a no-op (no noise) until the Sentry project + DSN exist. Session replay
// / profiling can be layered on later — they need a native build to exercise.
Sentry.init({
  dsn: process.env.EXPO_PUBLIC_SENTRY_DSN,
  enabled: !!process.env.EXPO_PUBLIC_SENTRY_DSN,
  environment: __DEV__ ? "development" : "production",
  tracesSampleRate: __DEV__ ? 1.0 : 0.2,
  enableNativeFramesTracking: !isRunningInExpoGo(),
});

const queryClient = new QueryClient();

function Guard() {
  const { status, role, userId } = useAuth();
  usePushRegistration(userId);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const target = routeForStatus(status, role);
    if (!target) return; // loading
    const current = "/" + segments.join("/");
    if (!current.startsWith(target.split("/").slice(0, 2).join("/"))) {
      router.replace(target as never);
    }
  }, [status, role, segments, router]);

  return <Slot />;
}

function RootLayout() {
  const [fontsLoaded] = useFonts(fontMap);
  if (!fontsLoaded) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <Guard />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

// Sentry.wrap enables the React error boundary + native crash linkage.
export default Sentry.wrap(RootLayout);
