import { useEffect, useState } from "react";
import * as Updates from "expo-updates";

/** A slow network must never hold the app's first screen for longer than this. */
export const STARTUP_UPDATE_LIMIT_MS = 3000;

/**
 * On launch, look for a newer JavaScript update (OTA) and apply it before
 * the app shows, so testers and users are on the latest build from the first
 * screen instead of the second launch.
 *
 * Gives up after STARTUP_UPDATE_LIMIT_MS and shows the app as it is. A download
 * that finishes after that is not applied now (no reload in the middle of
 * someone's session); expo-updates runs it on the next cold start.
 *
 * Returns true once the app may render.
 */
export function useStartupUpdate(): boolean {
  // False in development builds and Expo Go, so this only runs in release builds.
  const skip = !Updates.isEnabled;
  const [ready, setReady] = useState(skip);

  useEffect(() => {
    if (skip) return;
    let gaveUp = false;
    const timer = setTimeout(() => {
      gaveUp = true;
      setReady(true);
    }, STARTUP_UPDATE_LIMIT_MS);

    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (gaveUp) return;
        if (check.isAvailable) {
          const fetched = await Updates.fetchUpdateAsync();
          if (!gaveUp && fetched.isNew) {
            clearTimeout(timer);
            await Updates.reloadAsync();
            return;
          }
        }
      } catch {
        // Offline, or the update server is down: start with what we have.
      }
      clearTimeout(timer);
      if (!gaveUp) setReady(true);
    })();

    return () => clearTimeout(timer);
  }, [skip]);

  return ready;
}
