import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Card } from "./Card";
import { Icon, type IconName } from "./Icon";
import { Text } from "./Text";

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
  children,
}: {
  label: string;
  icon?: IconName;
  action?: string;
  onAction?: () => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  return (
    <Card>
      <View style={{ flexDirection: row, justifyContent: "space-between", alignItems: "center", gap: t.spacing.sm }}>
        <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.sm, flex: 1, minWidth: 0 }}>
          {icon ? <Icon name={icon} size={20} color={t.color.muted} /> : null}
          <Text
            numberOfLines={1}
            style={{
              flexShrink: 1,
              fontSize: t.font.size.title,
              lineHeight: t.font.line.title,
              color: t.color.ink,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {label}
          </Text>
        </View>
        {action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={onAction}
            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
          >
            <Text
              numberOfLines={1}
              style={{
                color: t.color.primary,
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
