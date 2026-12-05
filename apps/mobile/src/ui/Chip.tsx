import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { useI18n } from "../i18n/useI18n";
import { tapSelection } from "../lib/haptics";

/**
 * The shared chip box.
 *
 * The radius is `chip` (9), not `pill`. A fully-round end made every filter row
 * read as a strip of toggles floating free of the content under it; on a screen
 * that stacks a filter row, a status row and a skill row there was no straight
 * edge anywhere for the eye to line up against. A soft rectangle sits on the
 * same grid as the cards, inputs and buttons around it.
 *
 * Height went 36 → 40 so a chip clears the tap minimum on its own box rather
 * than leaning on hitSlop, which does nothing for a user aiming at it.
 */
const useBox = () => {
  const t = useTheme();
  return {
    minHeight: 40,
    paddingHorizontal: t.spacing.ms,
    borderRadius: t.radius.chip,
  } as const;
};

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
  icon,
}: {
  label: string;
  onRemove?: () => void;
  selected?: boolean;
  onPress?: () => void;
  /** Optional leading glyph. Sized off the icon scale so two chips in a row agree. */
  icon?: Parameters<typeof Icon>[0]["name"];
}) {
  const t = useTheme();
  const i18n = useI18n();
  const box = useBox();
  // Refresh: no outlines. A soft neutral fill at rest, solid forest when
  // selected; the selected state still reads in greyscale (dark vs light).
  const refresh = t.design === "refresh";
  const fg = refresh ? (selected ? t.color.onPrimary : t.color.ink) : selected ? t.color.onPrimaryTint : t.color.ink;
  const body = (
    <View
      style={{
        ...box,
        // A read-only tag in Refresh is compact: nothing here is aimed at.
        ...(refresh && !onPress && !onRemove ? { minHeight: 30, paddingHorizontal: 10 } : null),
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "center",
        gap: 6,
        backgroundColor: refresh ? (selected ? t.color.primary : t.color.slateTint) : selected ? t.color.primaryTint : t.color.surface,
        borderColor: selected ? t.color.primary : t.color.fieldBorder,
        // A selected chip carries its state on the fill AND the border weight,
        // so it still reads as selected in greyscale and at a glance.
        borderWidth: refresh ? 0 : selected ? 1.5 : 1,
        maxWidth: 220,
      }}
    >
      {icon ? <Icon name={icon} size={t.icon.xs} color={fg} /> : null}
      <Text
        raw
        numberOfLines={1}
        style={{
          flexShrink: 1,
          color: fg,
          fontSize: t.font.size.meta,
          lineHeight: t.font.line.meta,
          fontFamily: refresh ? t.font.family.uiMedium : t.font.family.uiBold,
        }}
      >
        {label}
      </Text>
      {onRemove ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t("Remove {label}", { label })}
          hitSlop={12}
          onPress={onRemove}
        >
          <Icon name="close" size={t.icon.xs} color={fg} />
        </Pressable>
      ) : null}
    </View>
  );
  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected }}
        hitSlop={6}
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
 * flat and muted so it never reads as tappable. It is shorter than the
 * interactive chip on purpose: nothing here is aimed at, and matching the 40pt
 * tap height would make a skill list claim more of the card than it earns.
 */
export function Tag({ label }: { label: string }) {
  const t = useTheme();
  const box = useBox();
  return (
    <View
      style={{
        ...box,
        minHeight: 32,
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
  const box = useBox();
  const shown = items.slice(0, max);
  const extra = items.length - shown.length;
  return (
    <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
      {shown.map((item) => (
        <Tag key={item} label={item} />
      ))}
      {extra > 0 ? (
        <View style={{ ...box, minHeight: 32, justifyContent: "center" }}>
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
