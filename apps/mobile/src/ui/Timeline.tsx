import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";
export function TimelineItem({ title, meta }: { title: string; meta: string }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ paddingVertical: 5, paddingLeft: i18n.isRTL ? 0 : 18, paddingRight: i18n.isRTL ? 18 : 0, position: "relative" }}>
      <View style={{ position: "absolute", left: i18n.isRTL ? undefined : 0, right: i18n.isRTL ? 0 : undefined, top: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: t.color.emerald }} />
      <Text raw style={{ fontFamily: t.font.family.display, fontSize: 14 }}>{title}</Text>
      <Text raw style={{ color: t.color.muted, fontSize: 11.5 }}>{meta}</Text>
    </View>
  );
}
