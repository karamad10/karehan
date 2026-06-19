import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { themes, type Tokens } from "./tokens";

export type ThemePreference = "system" | "light" | "dark";

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

export const ThemeContext = createContext<Tokens>(themes.light);
export const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: "system",
  setPreference: async () => {},
});

const storageKey = "talentsouq.theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>("system");

  useEffect(() => {
    SecureStore.getItemAsync(storageKey).then((stored) => {
      if (stored === "light" || stored === "dark" || stored === "system") {
        setPreferenceState(stored);
      }
    });
  }, []);

  const preferenceValue = useMemo<ThemePreferenceValue>(
    () => ({
      preference,
      setPreference: async (next) => {
        await SecureStore.setItemAsync(storageKey, next);
        setPreferenceState(next);
      },
    }),
    [preference],
  );

  const mode =
    preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;

  return (
    <ThemePreferenceContext.Provider value={preferenceValue}>
      <ThemeContext.Provider value={themes[mode]}>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        {children}
      </ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}
