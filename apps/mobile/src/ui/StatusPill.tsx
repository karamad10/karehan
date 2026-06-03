import { View } from "react-native";
import { statusMeta, type ApplicationStatus } from "@karehan/shared";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

const COLORS: Record<string, { bg: string; fg: string }> = {
  neutral: { bg: "#EFE9DF", fg: "#7A6F59" }, review: { bg: "#FBEFD8", fg: "#BC8118" },
  shortlist: { bg: "#E3EDE6", fg: "#164C3F" }, rejected: { bg: "#F3DEDA", fg: "#B4453A" }, hired: { bg: "#1F6F5C", fg: "#FFFFFF" },
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const t = useTheme(); const { label, variant } = statusMeta(status); const c = COLORS[variant];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9, alignSelf: "flex-start" }}>
      <Text style={{ color: c.fg, fontSize: t.font.size.micro, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
