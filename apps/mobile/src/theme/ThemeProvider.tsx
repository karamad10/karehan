import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { themes, themesArabic, type Tokens } from "./tokens";
import { useI18n } from "../i18n/useI18n";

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

/**
 * Light-first: the default follows the system, and an unset system preference
 * resolves to light. Dark is a full-parity theme, not an afterthought — every
 * token pair in both modes is contrast-verified in __tests__/contrast.test.ts.
 *
 * Must be mounted INSIDE <I18nProvider>: the resolved theme carries the font
 * family set, which is Arabic-capable only when the language is Arabic.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const { language } = useI18n();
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

  const mode = preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;
  const theme = (language === "ar" ? themesArabic : themes)[mode];

  return (
    <ThemePreferenceContext.Provider value={preferenceValue}>
      <ThemeContext.Provider value={theme}>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        {children}
      </ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}
