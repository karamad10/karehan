import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { roleThemes, themes, type ThemeRole, type Tokens } from "./tokens";

export type ThemePreference = "system" | "light" | "dark";

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
};

export const ThemeContext = createContext<Tokens>(themes.dark);
export const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: "dark",
  setPreference: async () => {},
});

const storageKey = "talentsouq.theme";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  // Premium redesign ships dark-by-default; light is selectable in settings.
  const [preference, setPreferenceState] = useState<ThemePreference>("dark");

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

/**
 * Overrides the ambient theme with a role-specific accent (Seeker = teal,
 * Employer = violet) while inheriting the resolved light/dark mode from the
 * global <ThemeProvider>. Mount once at the top of each role stack layout.
 */
export function RoleThemeProvider({ role, children }: { role: ThemeRole; children: ReactNode }) {
  const base = useContext(ThemeContext);
  const theme = roleThemes[base.mode][role];
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}
