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

  // Refresh: a plain white card like the sections around it, the text a touch
  // larger; no icon chip and no decorative rule.
  return (
    <View
      style={{
        backgroundColor: t.color.surface,
        borderRadius: t.radius.lg,
        padding: t.spacing.md,
        gap: t.spacing.sm,
        borderWidth: t.card.borderWidth,
        borderColor: t.color.line,
        ...t.card.shadow,
      }}
    >
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ color: t.color.ink, fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold }}>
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
      <Text raw style={{ color: has ? t.color.ink : t.color.muted, fontSize: t.font.size.body, lineHeight: 23, textAlign: isRTL ? "right" : "left" }}>
        {has ? text : tr(emptyText)}
      </Text>
    </View>
  );
}