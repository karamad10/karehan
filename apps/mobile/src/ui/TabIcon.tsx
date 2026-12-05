import { createElement } from "react";
import { useTheme } from "../theme/useTheme";
import { phosphorForSymbol } from "./phosphor";
import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import type { ColorValue } from "react-native";

type TabSymbol = {
  ios: {
    active: SFSymbol;
    inactive: SFSymbol;
  };
  android: AndroidSymbol;
  web: AndroidSymbol;
  /** Point-size nudge for symbols whose glyph reads smaller at the same size
   *  (wide/short ones like `person.3`), so the nav row stays visually even. */
  sizeAdjust?: number;
};

type TabIconProps = {
  symbol: TabSymbol;
  color: ColorValue;
  focused: boolean;
  size?: number;
};

export function TabIcon({ symbol, color, focused, size = 24 }: TabIconProps) {
  const t = useTheme();
  const s = size + (symbol.sizeAdjust ?? 0);
  // Design experiment: Refresh draws the tabs with Phosphor, filled when active.
  const glyph = t.design === "refresh" ? phosphorForSymbol(symbol.ios.inactive) : undefined;
  if (glyph) return createElement(glyph, { size, color: String(color), weight: focused ? "fill" : "regular" });
  return (
    <SymbolView
      name={{
        ios: focused ? symbol.ios.active : symbol.ios.inactive,
        android: symbol.android,
        web: symbol.web,
      }}
      tintColor={color}
      size={s}
      type={focused ? "hierarchical" : "monochrome"}
      style={{ height: s, width: s }}
    />
  );
}

export const tabSymbols = {
  home: {
    ios: { active: "house.fill", inactive: "house" },
    android: "home",
    web: "home",
  },
  jobs: {
    ios: { active: "briefcase.fill", inactive: "briefcase" },
    android: "work",
    web: "work",
  },
  saved: {
    ios: { active: "bookmark.fill", inactive: "bookmark" },
    android: "bookmark",
    web: "bookmark",
  },
  messages: {
    ios: { active: "message.fill", inactive: "message" },
    android: "message",
    web: "message",
  },
  applications: {
    ios: { active: "list.bullet.clipboard.fill", inactive: "list.bullet.clipboard" },
    android: "assignment",
    web: "assignment",
  },
  profile: {
    ios: { active: "person.crop.circle.fill", inactive: "person.crop.circle" },
    android: "account_circle",
    web: "account_circle",
  },
  ai: {
    ios: { active: "sparkles", inactive: "sparkles" },
    android: "auto_awesome",
    web: "auto_awesome",
  },
  dashboard: {
    ios: { active: "square.grid.2x2.fill", inactive: "square.grid.2x2" },
    android: "dashboard",
    web: "dashboard",
  },
  applicants: {
    ios: { active: "person.2.fill", inactive: "person.2" },
    android: "group",
    web: "group",
    sizeAdjust: 3,
  },
} satisfies Record<string, TabSymbol>;
