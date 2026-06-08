import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

function translateChildren(children: TextProps["children"], t: (key: string) => string) {
  if (typeof children === "string") return t(children);
  if (Array.isArray(children)) {
    return children.map((child) => (typeof child === "string" ? t(child) : child));
  }
  return children;
}

export function Text({ style, children, ...rest }: TextProps) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <RNText
      style={[
        {
          color: t.color.ink,
          fontSize: t.font.md,
          fontFamily: t.font.family.ui,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
        },
        style,
      ]}
      {...rest}
    >
      {translateChildren(children, i18n.t)}
    </RNText>
  );
}

export function Display({ style, children, ...rest }: TextProps) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <RNText
      style={[
        {
          color: t.color.ink,
          fontSize: t.font.xl,
          fontFamily: t.font.family.display,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
        },
        style,
      ]}
      {...rest}
    >
      {translateChildren(children, i18n.t)}
    </RNText>
  );
}
