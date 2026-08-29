import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { roleTint } from "../theme/tokens";
import { Text } from "./Text";

type Role = "seeker" | "employer" | "admin";

const LABELS: Record<Role, string> = {
  seeker: "Job seeker",
  employer: "Employer",
  admin: "Admin",
};

/**
 * The ONLY component where the two sides of the marketplace look different.
 *
 * Every action in the app is brand teal for both roles; role identity lives
 * here, where the role IS the content. Replaces the seeker-teal/employer-violet
 * palette fork that used to repaint the entire theme.
 */
export function RoleBadge({ role }: { role: Role }) {
  const t = useTheme();
  const tint =
    role === "admin"
      ? { bg: t.color.slateTint, fg: t.color.slate }
      : roleTint[t.mode][role];
  return (
    <View
      style={{
        height: 22,
        paddingHorizontal: t.spacing.sm,
        borderRadius: t.radius.pill,
        backgroundColor: tint.bg,
        alignSelf: "flex-start",
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={1}
        style={{
          color: tint.fg,
          fontSize: t.font.size.micro,
          lineHeight: t.font.line.micro,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {LABELS[role]}
      </Text>
    </View>
  );
}
