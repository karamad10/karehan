import { createContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useColorScheme } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as SecureStore from "expo-secure-store";
import { buildTheme, themes, type DesignName, type RefreshFont, type Tokens } from "./tokens";
import { useI18n } from "../i18n/useI18n";

export type ThemePreference = "system" | "light" | "dark";

type ThemePreferenceValue = {
  preference: ThemePreference;
  setPreference: (preference: ThemePreference) => Promise<void>;
  /** Design experiment (Design lab, dev builds): which look, and Refresh's font pair. */
  design: DesignName;
  setDesign: (design: DesignName) => Promise<void>;
  refreshFont: RefreshFont;
  setRefreshFont: (font: RefreshFont) => Promise<void>;
};

export const ThemeContext = createContext<Tokens>(themes.light);
export const ThemePreferenceContext = createContext<ThemePreferenceValue>({
  preference: "system",
  setPreference: async () => {},
  design: "refresh",
  setDesign: async () => {},
  refreshFont: "bricolage",
  setRefreshFont: async () => {},
});

const storageKey = "talentsouq.theme";
const designKey = "talentsouq.design";
const refreshFontKey = "talentsouq.design.font";
const REFRESH_FONTS: RefreshFont[] = ["bricolage", "schibsted", "instrument"];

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
  // Design experiment branch: Refresh by default in development builds.
  const [design, setDesignState] = useState<DesignName>("refresh");
  const [refreshFont, setRefreshFontState] = useState<RefreshFont>("bricolage");

  useEffect(() => {
    SecureStore.getItemAsync(storageKey).then((stored) => {
      if (stored === "light" || stored === "dark" || stored === "system") {
        setPreferenceState(stored);
      }
    });
    // The experiment is a development tool: a release build always gets Classic.
    if (__DEV__) {
      SecureStore.getItemAsync(designKey).then((stored) => {
        if (stored === "classic" || stored === "refresh") setDesignState(stored);
      });
      SecureStore.getItemAsync(refreshFontKey).then((stored) => {
        if (REFRESH_FONTS.includes(stored as RefreshFont)) setRefreshFontState(stored as RefreshFont);
      });
    }
  }, []);

  const preferenceValue = useMemo<ThemePreferenceValue>(
    () => ({
      preference,
      setPreference: async (next) => {
        await SecureStore.setItemAsync(storageKey, next);
        setPreferenceState(next);
      },
      design,
      setDesign: async (next) => {
        await SecureStore.setItemAsync(designKey, next);
        setDesignState(next);
      },
      refreshFont,
      setRefreshFont: async (next) => {
        await SecureStore.setItemAsync(refreshFontKey, next);
        setRefreshFontState(next);
      },
    }),
    [preference, design, refreshFont],
  );

  const mode = preference === "system" ? (systemScheme === "dark" ? "dark" : "light") : preference;
  // Refresh is the app's design. Release builds always get it (with the
  // Bricolage + Instrument pair); the Design lab can still switch a
  // development build back to Classic for comparison.
  const theme = buildTheme(mode, language, __DEV__ ? design : "refresh", __DEV__ ? refreshFont : "bricolage") as Tokens;

  return (
    <ThemePreferenceContext.Provider value={preferenceValue}>
      <ThemeContext.Provider value={theme}>
        <StatusBar style={mode === "dark" ? "light" : "dark"} />
        {children}
      </ThemeContext.Provider>
    </ThemePreferenceContext.Provider>
  );
}
