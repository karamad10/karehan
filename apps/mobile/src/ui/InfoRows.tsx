import { Linking, Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

export type InfoRow = {
  /** A short translation key ("Industry"). Omit when an icon says it. */
  label?: string;
  icon?: IconName;
  value: string | null | undefined;
  /** Makes the value a link: mailto:, tel: or https:. */
  href?: string;
  /** Edit in place: the row opens a picker (shown with a chevron). */
  onPress?: () => void;
  /** Shown instead of the row being skipped when there is no value yet. */
  emptyText?: string;
};

/**
 * Facts as label / value rows with a hairline between them.
 *
 * Profile details used to be one paragraph of "Industry: Design · Size: 11–50
 * · HQ: Dubai" lines, so the eye had to find each value inside its own label.
 * Here the labels sit quietly in a column and the values line up, so the card
 * reads straight down. Empty values are skipped; nothing renders when all are.
 */
export function InfoRows({ rows }: { rows: InfoRow[] }) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  const shown = rows.filter((r) => (r.value && String(r.value).trim()) || (r.onPress && r.emptyText));
  if (!shown.length) return null;

  return (
    <View>
      {shown.map((r, i) => {
        const value = (
          <Text
            raw
            style={{
              color: r.href ? t.color.primary : r.value ? t.color.ink : t.color.subtle,
              fontSize: t.font.size.body,
              lineHeight: t.font.line.body,
              textAlign: i18n.isRTL ? "right" : "left",
            }}
          >
            {r.value || i18n.t(r.emptyText ?? "")}
          </Text>
        );
        return (
          <View
            key={`${r.label ?? r.icon}-${i}`}
            style={{
              flexDirection: row,
              alignItems: "center",
              gap: t.spacing.ms,
              paddingVertical: 10,
              borderTopWidth: i === 0 ? 0 : 1,
              borderTopColor: t.color.line,
            }}
          >
            {r.icon ? (
              <Icon name={r.icon} size={t.icon.sm} color={t.color.muted} />
            ) : r.label ? (
              <Text
                style={{
                  width: 104,
                  color: t.color.muted,
                  fontSize: t.font.size.meta,
                  lineHeight: t.font.line.meta,
                }}
              >
                {r.label}
              </Text>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {r.onPress ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${r.label ? i18n.t(r.label) : ""} ${r.value ?? ""}`.trim()}
                  onPress={r.onPress}
                  hitSlop={8}
                  style={({ pressed }) => ({ flexDirection: row, alignItems: "center", gap: t.spacing.xs, opacity: pressed ? 0.6 : 1 })}
                >
                  <View style={{ flex: 1, minWidth: 0 }}>{value}</View>
                  <Icon name={i18n.isRTL ? "chevronLeft" : "chevronRight"} size={t.icon.xs} color={t.color.subtle} />
                </Pressable>
              ) : r.href ? (
                <Pressable accessibilityRole="link" onPress={() => Linking.openURL(r.href!).catch(() => undefined)} hitSlop={6}>
                  {value}
                </Pressable>
              ) : (
                value
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}
