import { createContext, type ReactNode } from "react";
import { tokens, type Tokens } from "./tokens";

export const ThemeContext = createContext<Tokens>(tokens);

export function ThemeProvider({ children }: { children: ReactNode }) {
  return <ThemeContext.Provider value={tokens}>{children}</ThemeContext.Provider>;
}
