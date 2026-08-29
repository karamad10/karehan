import { useState } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";

/**
 * Long user-supplied copy: job descriptions, company blurbs, cover letters.
 *
 * The app's two longest paragraphs — the job description and the company
 * description on the job detail screen — previously rendered with no fontSize
 * and no lineHeight at all, inheriting a 16px default at the typeface's own
 * cramped leading. They were walls of text.
 *
 * Collapses to `lines` with a Read more toggle so a long description cannot
 * push the rest of the screen off the fold.
 */
export function Prose({
  children,
  lines = 6,
  collapsible = true,
}: {
  children: string;
  lines?: number;
  collapsible?: boolean;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const clamped = collapsible && !expanded;

  return (
    <View style={{ gap: t.spacing.sm }}>
      <Text
        raw
        numberOfLines={clamped ? lines : undefined}
        onTextLayout={(e) => {
          // Only offer the toggle when the text actually exceeds the clamp.
          if (!expanded && e.nativeEvent.lines.length > lines) setOverflows(true);
        }}
        style={{
          color: t.color.ink,
          fontSize: t.font.size.body,
          lineHeight: t.font.line.body,
        }}
      >
        {children}
      </Text>
      {collapsible && overflows ? (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded }}
          hitSlop={12}
          onPress={() => setExpanded((v) => !v)}
          style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, alignSelf: "flex-start" })}
        >
          <Text
            style={{
              color: t.color.primary,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {expanded ? "Show less" : "Read more"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
