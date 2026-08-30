import { type ReactNode } from "react";
import { View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { useTheme } from "../theme/useTheme";
import { Display, Text } from "./Text";

function EnvelopeMark({ color }: { color: string }) {
  return (
    <Svg width={34} height={34} viewBox="0 0 34 34" fill="none">
      <Rect x={4} y={8} width={26} height={18} rx={3.5} stroke={color} strokeWidth={1.8} />
      <Path
        d="M5 9.5 L17 18 L29 9.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/**
 * Centred brand hero shared by the auth "email" screens (check-your-email,
 * verify-email) so they read as one family with the transactional emails:
 * brand wordmark, amber hairline, tinted envelope emblem, then headline
 * + body. `title`/`body` stay translatable; the wordmark is `raw`.
 */
export function AuthNotice({
  title,
  body,
  children,
}: {
  title: string;
  body: string;
  children?: ReactNode;
}) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", paddingTop: t.spacing.xl, gap: t.spacing.md }}>
      <View style={{ alignItems: "center", gap: 7 }}>
        <Text
          raw
          style={{ fontFamily: t.font.family.display, fontSize: t.font.size.lg, lineHeight: t.font.line.lg, color: t.color.primary }}
        >
          TalentSouq
        </Text>
        <View style={{ width: 26, height: 2, borderRadius: 2, backgroundColor: t.color.primary }} />
      </View>

      <View
        style={{
          width: 76,
          height: 76,
          borderRadius: t.radius.lg,
          backgroundColor: t.color.primaryTint,
          borderWidth: 1,
          borderColor: t.color.line,
          alignItems: "center",
          justifyContent: "center",
          marginTop: t.spacing.sm,
        }}
      >
        <EnvelopeMark color={t.color.primaryDeep} />
      </View>

      <Display style={{ textAlign: "center", marginTop: t.spacing.xs }}>{title}</Display>
      <Text
        style={{ color: t.color.muted, textAlign: "center", fontSize: t.font.size.body, lineHeight: 22, maxWidth: 300 }}
      >
        {body}
      </Text>

      {children ? (
        <View style={{ alignSelf: "stretch", marginTop: t.spacing.sm, gap: t.spacing.sm }}>{children}</View>
      ) : null}
    </View>
  );
}
