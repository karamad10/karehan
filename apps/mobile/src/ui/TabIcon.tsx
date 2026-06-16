import { SymbolView, type AndroidSymbol, type SFSymbol } from "expo-symbols";
import type { ColorValue } from "react-native";

type TabSymbol = {
  ios: {
    active: SFSymbol;
    inactive: SFSymbol;
  };
  android: AndroidSymbol;
  web: AndroidSymbol;
};

type TabIconProps = {
  symbol: TabSymbol;
  color: ColorValue;
  focused: boolean;
  size?: number;
};

export function TabIcon({ symbol, color, focused, size = 24 }: TabIconProps) {
  return (
    <SymbolView
      name={{
        ios: focused ? symbol.ios.active : symbol.ios.inactive,
        android: symbol.android,
        web: symbol.web,
      }}
      tintColor={color}
      size={size}
      type={focused ? "hierarchical" : "monochrome"}
      style={{ height: size, width: size }}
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
  dashboard: {
    ios: { active: "square.grid.2x2.fill", inactive: "square.grid.2x2" },
    android: "dashboard",
    web: "dashboard",
  },
  applicants: {
    ios: { active: "person.3.fill", inactive: "person.3" },
    android: "group",
    web: "group",
  },
} satisfies Record<string, TabSymbol>;
