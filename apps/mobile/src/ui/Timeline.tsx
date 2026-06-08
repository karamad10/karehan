import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
export function TimelineItem({ title, meta }: { title: string; meta: string }) {
  const t = useTheme();
  return (
    <View style={{ paddingVertical: 5, paddingLeft: 18, position: "relative" }}>
      <View style={{ position: "absolute", left: 0, top: 9, width: 9, height: 9, borderRadius: 5, backgroundColor: t.color.emerald }} />
      <Text style={{ fontFamily: t.font.family.display, fontSize: 14 }}>{title}</Text>
      <Text style={{ color: t.color.muted, fontSize: 11.5 }}>{meta}</Text>
    </View>
  );
}
