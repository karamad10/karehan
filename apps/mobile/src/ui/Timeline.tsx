import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

/** One dated entry in an experience/education list, with a leading brand dot. */
export function TimelineItem({ title, meta }: { title: string; meta: string }) {
  const t = useTheme();
  const i18n = useI18n();
  const inset = t.spacing.lg;
  return (
    <View
      style={{
        paddingVertical: t.spacing.sm,
        paddingLeft: i18n.isRTL ? 0 : inset,
        paddingRight: i18n.isRTL ? inset : 0,
        position: "relative",
      }}
    >
      <View
        style={{
          position: "absolute",
          left: i18n.isRTL ? undefined : 0,
          right: i18n.isRTL ? 0 : undefined,
          top: 12,
          width: 8,
          height: 8,
          borderRadius: t.radius.pill,
          backgroundColor: t.color.primary,
        }}
      />
      <Text
        raw
        style={{
          fontFamily: t.font.family.uiBold,
          fontSize: t.font.size.body,
          lineHeight: t.font.line.body,
          color: t.color.ink,
        }}
      >
        {title}
      </Text>
      <Text
        raw
        style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
      >
        {meta}
      </Text>
    </View>
  );
}
