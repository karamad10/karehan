import type { ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { tapSelection } from "../lib/haptics";

/**
 * One collapsible row of a filters screen. Collapsed it shows the label and the
 * current value ("Any" when unset); expanded it renders its controls below.
 * Controlled by the parent so screens can keep a single section open at a time.
 */
export function FilterSection({
  label,
  value,
  active,
  expanded,
  onToggle,
  children,
}: {
  label: string;
  /** Summary shown on the right of the row; caller passes "Any" (translated) when unset. */
  value: string;
  /** Highlights the summary when the section has an active filter. */
  active: boolean;
  expanded: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: t.color.line }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => {
          tapSelection();
          onToggle();
        }}
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "center",
          gap: t.spacing.sm,
          minHeight: 44,
          paddingVertical: t.spacing.ms,
        }}
      >
        <Text style={{ flex: 1, fontSize: t.font.size.body, lineHeight: t.font.line.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
          {label}
        </Text>
        <Text
          raw
          numberOfLines={1}
          style={{
            maxWidth: "45%",
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            color: active ? t.color.primaryDeep : t.color.muted,
            fontFamily: active ? t.font.family.uiBold : t.font.family.ui,
          }}
        >
          {value}
        </Text>
        <View style={{ transform: [{ rotate: expanded ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" size={t.icon.sm} color={t.color.muted} />
        </View>
      </Pressable>
      {expanded ? <View style={{ paddingBottom: t.spacing.md, gap: t.spacing.sm }}>{children}</View> : null}
    </View>
  );
}
