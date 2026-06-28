import { type ReactNode } from "react";
import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Display, Text } from "./Text";

/**
 * In-page screen title (Sage editorial header): an uppercase eyebrow kicker over
 * a large display title, with a hairline separating the header from content.
 * Tab roots hide the native header and render this instead, so the title and
 * actions (bell, etc.) share one aligned row.
 */
export function PageTitle({
  title,
  eyebrow,
  right,
}: {
  title: string;
  /** Uppercase kicker shown above the title, e.g. "YOUR FEED". */
  eyebrow?: string;
  right?: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View
      style={{
        borderBottomWidth: 1,
        borderBottomColor: t.color.line,
        paddingBottom: t.spacing.md,
      }}
    >
      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "flex-end",
          justifyContent: "space-between",
          gap: t.spacing.sm,
          minHeight: 44,
        }}
      >
        <View style={{ flex: 1, gap: 5 }}>
          {eyebrow ? (
            <Text
              raw
              style={{
                fontFamily: t.font.family.display,
                fontSize: 11,
                letterSpacing: 1.4,
                textTransform: "uppercase",
                color: t.color.primary,
                textAlign: i18n.isRTL ? "right" : "left",
              }}
            >
              {i18n.t(eyebrow)}
            </Text>
          ) : null}
          <Display style={{ fontSize: t.font.size.display, letterSpacing: -0.5 }}>
            {title}
          </Display>
        </View>
        {right}
      </View>
    </View>
  );
}
