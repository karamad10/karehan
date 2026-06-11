import { useContext } from "react";
import { ThemeContext, ThemePreferenceContext } from "./ThemeProvider";
export const useTheme = () => useContext(ThemeContext);
export const useThemePreference = () => useContext(ThemePreferenceContext);
