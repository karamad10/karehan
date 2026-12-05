import { type ReactNode } from "react";
import { Pressable, View, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Card } from "./Card";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";
import { PillButton } from "./PillButton";

/**
 * A titled block.
 *
 * The label used to render at 10px ALL-CAPS with 1.4 letter-spacing on all 45
 * call sites — nine stacked down the seeker profile, and one on every row of
 * the employer applicant inbox reading "APPLICANT". It was the single largest
 * contributor to the app shouting at the user.
 *
 * It is now a normal sentence-case heading. Beyond the visual noise, the old
 * treatment was also broken in Arabic: `.toUpperCase()` is a no-op on Arabic
 * script and the letter-spacing breaks cursive joining.
 */
export function SectionCard({
  label,
  icon,
  action,
  onAction,
  count,
  children,
  style,
  accentIcon = false,
}: {
  /** Refresh: tint the bare icon with the warm accent (the Home dashboards). */
  accentIcon?: boolean;
  label: string;
  /**
   * A tally shown after the title ("Folders · 3"). Passed separately so the
   * title stays a translation key — callers used to bake the number into the
   * label, which no table entry could ever match.
   */
  count?: number;
  icon?: IconName;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
  /** Forwarded to the card shell. `CardCarousel` uses it to equalise heights. */
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";

  // Call sites bake the lifecycle stage into the label ("03 · Interview —
  // Interview center") so the rail from the web prototype survives as text.
  // Rendered on one line, that prefix was fighting the title and the action
  // link for space and clipping mid-word. Splitting it into a small eyebrow
  // above the title keeps the stage info without the title ever truncating.
  const dashIndex = label.indexOf(" — ");
  const eyebrow = dashIndex === -1 ? null : label.slice(0, dashIndex);
  const title = dashIndex === -1 ? label : label.slice(dashIndex + 3);

  return (
    <Card style={style}>
      <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center", gap: t.spacing.sm }}>
        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flex: 1, minWidth: 0 }}>
          {/* The icon carries the card's only colour. Grey-on-white gave every
              card the same weightless header; a tinted chip gives the eye an
              anchor per section without a second accent colour. */}
          {icon && !t.iconChip ? (
            // Refresh: the icon bare, in ink, the way a document heading carries one.
            <Icon name={icon} size={t.icon.lg} color={accentIcon ? t.sectionIcon : t.color.ink} />
          ) : icon ? (
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: t.radius.sm,
                backgroundColor: t.color.primaryTint,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name={icon} size={t.icon.md} color={t.color.onPrimaryTint} />
            </View>
          ) : null}
          <View style={{ flexShrink: 1, minWidth: 0 }}>
            {eyebrow ? (
              <Text
                numberOfLines={1}
                style={{
                  fontSize: t.font.size.micro,
                  lineHeight: t.font.line.micro,
                  color: t.color.subtle,
                  fontFamily: t.font.family.uiBold,
                }}
              >
                {eyebrow}
              </Text>
            ) : null}
            {/* Two lines, not one: beside an action link a long title like
                "Vacancy management" was cut to "Vacancy m…" on narrow phones. */}
            <Text
              raw
              numberOfLines={2}
              style={{
                fontSize: t.font.size.title,
                lineHeight: t.font.line.title,
                color: t.color.ink,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {count === undefined ? i18n.t(title) : `${i18n.t(title)} · ${count}`}
            </Text>
          </View>
        </View>
        {action && t.design === "refresh" ? (
          // Refresh: an outlined pill in the brand green with a small chevron,
          // so it reads as a button, not a pale tag.
          <PillButton label={action} onPress={onAction} trailingChevron />
        ) : action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={onAction}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text
              numberOfLines={1}
              style={{
                color: t.color.onPrimaryTint,
                backgroundColor: t.color.primaryTint,
                overflow: "hidden",
                borderRadius: t.radius.chip,
                // Refresh: a smaller, quieter chip; the hitSlop keeps the target.
                paddingHorizontal: t.design === "refresh" ? 10 : t.spacing.ms,
                // 9 top and bottom puts a 13pt line in a 36pt box; with the
                // hitSlop below it clears the tap minimum in both directions.
                paddingVertical: t.design === "refresh" ? 5 : 9,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
              }}
            >
              {action}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {children}
    </Card>
  );
}
