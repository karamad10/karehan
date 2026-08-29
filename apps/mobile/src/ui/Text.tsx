import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

/**
 * `raw` opts a Text/Display out of auto-translation. Use it for dynamic,
 * user-supplied content (names, company names, job titles, descriptions) that
 * must never be run through the translation table — otherwise a value that
 * happens to equal a UI key (e.g. a company literally named "Open") would be
 * silently replaced with its Arabic translation.
 */
type AppTextProps = TextProps & { raw?: boolean };

function translateChildren(children: TextProps["children"], t: (key: string) => string) {
  if (typeof children === "string") return t(children);
  if (Array.isArray(children)) {
    return children.map((child) => (typeof child === "string" ? t(child) : child));
  }
  return children;
}

export function Text({ style, children, raw, ...rest }: AppTextProps) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <RNText
      style={[
        {
          color: t.color.ink,
          fontSize: t.font.size.body,
          lineHeight: t.font.line.body,
          fontFamily: t.font.family.ui,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
        },
        style,
      ]}
      {...rest}
    >
      {raw ? children : translateChildren(children, i18n.t)}
    </RNText>
  );
}

export function Display({ style, children, raw, ...rest }: AppTextProps) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <RNText
      style={[
        {
          color: t.color.ink,
          fontSize: t.font.size.display,
          lineHeight: t.font.line.display,
          letterSpacing: t.font.tracking.display,
          fontFamily: t.font.family.display,
          textAlign: i18n.isRTL ? "right" : "left",
          writingDirection: i18n.isRTL ? "rtl" : "ltr",
        },
        style,
      ]}
      {...rest}
    >
      {raw ? children : translateChildren(children, i18n.t)}
    </RNText>
  );
}
