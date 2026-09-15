import { useRouter } from "expo-router";
import { ErrorFallback } from "../src/ui/AppErrorBoundary";

/**
 * Rendered when a navigation resolves to a route that does not exist — a stale
 * deep link, a push notification pointing at a screen that has since been
 * renamed, or a typo in a `router.push` path.
 *
 * Without this file Expo Router falls back to its own developer-facing
 * "Unmatched Route" page, which in a release build is a near-blank screen with
 * no way back. This gives the user a way home instead.
 */
export default function NotFound() {
  const router = useRouter();
  return (
    <ErrorFallback
      title="Page not found"
      message="That link points somewhere that no longer exists in the app."
      retryLabel="Go back"
      onRetry={() => {
        if (router.canGoBack()) router.back();
        else router.replace("/");
      }}
    />
  );
}
