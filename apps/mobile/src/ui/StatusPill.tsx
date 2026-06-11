import { View } from "react-native";
import { statusMeta, type ApplicationStatus } from "@karehan/shared";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

const COLORS: Record<string, { bg: string; fg: string }> = {
  neutral: { bg: "#EEF1F5", fg: "#5D6675" }, review: { bg: "#FEF3C7", fg: "#B45309" },
  shortlist: { bg: "#D9F0E5", fg: "#065F46" }, rejected: { bg: "#FEE2E2", fg: "#B91C1C" }, hired: { bg: "#047857", fg: "#FFFFFF" },
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const t = useTheme(); const { label, variant } = statusMeta(status); const c = COLORS[variant];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9, alignSelf: "flex-start" }}>
      <Text style={{ color: c.fg, fontSize: t.font.size.micro, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
