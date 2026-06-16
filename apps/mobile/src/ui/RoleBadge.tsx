import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

type Role = "seeker" | "employer" | "admin";

const LABELS: Record<Role, string> = {
  seeker: "Job seeker",
  employer: "Employer",
  admin: "Admin",
};

/** The only place roles get a color: tinted text chips, never buttons. */
export function RoleBadge({ role }: { role: Role }) {
  const t = useTheme();
  const colors = {
    seeker: { bg: t.color.successTint, fg: t.color.successDeep },
    employer: { bg: t.color.slateTint, fg: t.color.slate },
    admin: { bg: t.color.line, fg: t.color.muted },
  }[role];
  return (
    <View
      style={{
        backgroundColor: colors.bg,
        borderRadius: t.radius.pill,
        paddingVertical: 2,
        paddingHorizontal: 8,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ color: colors.fg, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
        {LABELS[role]}
      </Text>
    </View>
  );
}
