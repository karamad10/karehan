import { View } from "react-native";
import { statusMeta, type ApplicationStatus, type StatusVariant } from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const t = useTheme(); const { label, variant } = statusMeta(status);
  // Keyed by StatusVariant (not `string`) so adding a funnel stage to the shared
  // enum fails the typecheck here instead of rendering `undefined.bg` at runtime.
  const COLORS: Record<StatusVariant, { bg: string; fg: string }> = {
    neutral: { bg: t.color.line, fg: t.color.muted }, review: { bg: t.color.accentTint, fg: t.color.accent },
    shortlist: { bg: t.color.successTint, fg: t.color.successDeep },
    interview: { bg: t.color.primaryTint, fg: t.color.primaryDeep },
    offer: { bg: t.color.accent, fg: t.color.onPrimary },
    rejected: { bg: t.color.dangerTint, fg: t.color.danger }, hired: { bg: t.color.success, fg: t.color.onPrimary },
  };
  const c = COLORS[variant];
  return (
    <View style={{ backgroundColor: c.bg, borderRadius: t.radius.pill, paddingVertical: 3, paddingHorizontal: 9, alignSelf: "flex-start" }}>
      <Text style={{ color: c.fg, fontSize: t.font.size.micro, fontWeight: "700" }}>{label}</Text>
    </View>
  );
}
