import { Pressable, View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { Icon } from "./Icon";
import { useI18n } from "../i18n/useI18n";

/**
 * An attached file (CV, document) with one action.
 *
 * The icon was the literal character `▤`, which renders as a tofu box on fonts
 * that lack it — and it was painted in `accent`, the Premium/Featured colour, on
 * a plain uploaded PDF. Every size in here was also off-scale (38/11/17/14/12/13).
 * Now an <Icon> on a neutral well, on the type scale, with a real tap target.
 */
export function FileRow({
  name,
  sub,
  actionLabel,
  onAction,
}: {
  name: string;
  sub?: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  return (
    <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.ms, minHeight: 44 }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: t.radius.md,
          backgroundColor: t.color.surface2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="doc" size={t.icon.md} color={t.color.muted} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          raw
          numberOfLines={1}
          style={{
            fontSize: t.font.size.body,
            lineHeight: t.font.line.body,
            fontFamily: t.font.family.uiBold,
            color: t.color.ink,
          }}
        >
          {name}
        </Text>
        {sub ? (
          <Text
            raw
            numberOfLines={1}
            style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}
          >
            {sub}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${i18n.t(actionLabel)}, ${name}`}
        hitSlop={12}
        onPress={onAction}
        style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1, paddingVertical: t.spacing.sm })}
      >
        <Text
          style={{
            color: t.color.primary,
            fontSize: t.font.size.meta,
            lineHeight: t.font.line.meta,
            fontFamily: t.font.family.uiBold,
          }}
        >
          {actionLabel}
        </Text>
      </Pressable>
    </View>
  );
}
