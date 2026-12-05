import { Pressable, View } from "react-native";
import { SectionCard, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { IconName } from "../ui/Icon";

/**
 * The profile's About text.
 *
 * Refresh (design experiment): not another card with an icon chip, but a lead
 * paragraph on the page: a small label and Edit link above, the text a size
 * up beside a thin orange rule, the way an editorial page sets its standfirst.
 * Classic keeps the SectionCard.
 */
export function AboutBlock({
  text,
  emptyText,
  onEdit,
  icon = "person",
  label = "About",
}: {
  text?: string | null;
  emptyText: string;
  /** Omit on someone else's profile: the block is then read-only. */
  onEdit?: () => void;
  icon?: IconName;
  label?: string;
}) {
  const t = useTheme();
  const { isRTL, t: tr } = useI18n();
  const has = !!text?.trim();

  if (t.design !== "refresh") {
    return (
      <SectionCard label={label} icon={icon} action={onEdit ? (has ? "Edit" : "+ Add") : undefined} onAction={onEdit}>
        {has ? <Text raw style={{ color: t.color.ink }}>{text}</Text> : <Text style={{ color: t.color.muted }}>{emptyText}</Text>}
      </SectionCard>
    );
  }

  return (
    <View style={{ gap: t.spacing.sm, paddingVertical: t.spacing.xs }}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, fontFamily: t.font.family.uiMedium }}>
          {label}
        </Text>
        {onEdit ? (
          <Pressable accessibilityRole="button" onPress={onEdit} hitSlop={12}>
            <Text style={{ color: t.color.accentDeep, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, fontFamily: t.font.family.uiMedium }}>
              {has ? "Edit" : "+ Add"}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <View
        style={{
          borderLeftWidth: isRTL ? 0 : 2,
          borderRightWidth: isRTL ? 2 : 0,
          borderColor: t.color.accent,
          paddingLeft: isRTL ? 0 : 14,
          paddingRight: isRTL ? 14 : 0,
        }}
      >
        <Text
          raw
          style={{
            color: has ? t.color.ink : t.color.muted,
            fontSize: 16.5,
            lineHeight: 26,
            textAlign: isRTL ? "right" : "left",
          }}
        >
          {has ? text : tr(emptyText)}
        </Text>
      </View>
    </View>
  );
}
