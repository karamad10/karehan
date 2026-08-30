import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { useI18n } from "../i18n/useI18n";
import { tapSelection } from "../lib/haptics";

const BOX = {
  minHeight: 36,
  paddingHorizontal: 12,
  borderRadius: 999,
} as const;

/**
 * Interactive chip: filters, selectable options, removable entries.
 *
 * `selected` now defaults to **false**. It defaulted to `true`, which meant
 * every read-only skill pill rendered in the brand "selected" tint — a
 * candidate card showed six chips that looked tappable and did nothing, sitting
 * directly under a row of real filter chips that looked identical. Read-only
 * labels belong in <Tag>, not here.
 */
export function Chip({
  label,
  onRemove,
  selected = false,
  onPress,
}: {
  label: string;
  onRemove?: () => void;
  selected?: boolean;
  onPress?: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const fg = selected ? t.color.primaryDeep : t.color.ink;
  const body = (
    <View
      style={{
        ...BOX,
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: selected ? t.color.primaryTint : t.color.surface,
        borderColor: selected ? t.color.primary : t.color.fieldBorder,
        borderWidth: 1,
        maxWidth: 220,
      }}
    >
      <Text
        raw
        numberOfLines={1}
        style={{
          flexShrink: 1,
          color: fg,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {label}
      </Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t("Remove {label}", { label })}
          hitSlop={10}
          onPress={onRemove}
        >
          <Icon name="close" size={14} color={fg} />
        </Pressable>
      ) : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        hitSlop={4}
        onPress={() => {
          tapSelection();
          onPress();
        }}
      >
        {body}
      </Pressable>
    );
  }
  return body;
}

/**
 * Read-only label in a chip-shaped box — skills, tags, keywords.
 *
 * Same geometry as <Chip> so a tag row and a filter row optically align, but
 * flat and muted so it never reads as tappable.
 */
export function Tag({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        ...BOX,
        justifyContent: "center",
        backgroundColor: t.color.surface2,
        maxWidth: 220,
      }}
    >
      <Text
        raw
        numberOfLines={1}
        style={{
          color: t.color.muted,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

/**
 * A tag row that stops at `max` and summarises the rest, so a candidate with 12
 * skills produces one line instead of four wrapped rows.
 */
export function TagList({ items, max = 3 }: { items: string[]; max?: number }) {
  const t = useTheme();
  const i18n = useI18n();
  const shown = items.slice(0, max);
  const extra = items.length - shown.length;
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
      {shown.map((item) => (
        <Tag key={item} label={item} />
      ))}
      {extra > 0 ? (
        <View style={{ ...BOX, justifyContent: "center" }}>
          <Text
            raw
            style={{ color: t.color.subtle, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
          >
            {i18n.t("+{count} more", { count: extra })}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
