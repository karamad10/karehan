import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Card, Icon } from "../../src/ui";
import type { IconName } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { ThemeToggle } from "../../src/theme/ThemeToggle";
import type { SignupRole } from "@talentsouq/shared";
import { useI18n } from "../../src/i18n/useI18n";

const TS_MARK = require("../../assets/images/ts-mark-ondark.png");

function RoleCard({
  icon,
  circleColor,
  title,
  body,
  onPress,
}: {
  icon: IconName;
  circleColor: string;
  title: string;
  body: string;
  onPress: () => void;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 14 }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: circleColor,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={26} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
          <Text style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, color: t.color.ink }}>
            {title}
          </Text>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: 18 }}>{body}</Text>
        </View>
        <Icon name="chevronRight" size={18} color={t.color.muted} />
      </View>
    </Card>
  );
}

export default function RoleScreen() {
  const router = useRouter();
  const t = useTheme();
  const { isRTL } = useI18n();
  const choose = (role: SignupRole) => router.push({ pathname: "/(auth)/sign-up", params: { role } });
  const rowDir = isRTL ? "row-reverse" : "row";

  return (
    <Screen scroll>
      {/* Logo lockup + sun/moon theme toggle (top-right, aligned to the top) */}
      <View style={{ flexDirection: rowDir, alignItems: "flex-start", marginTop: 4 }}>
        <View style={{ flexDirection: rowDir, alignItems: "center", gap: 12, flex: 1 }}>
          <Image source={TS_MARK} style={{ width: 54, height: 54 }} resizeMode="contain" />
          <View>
            <View style={{ flexDirection: "row" }}>
              <Text raw style={{ fontFamily: t.font.family.display, fontSize: 30, color: t.color.ink }}>
                Talent
              </Text>
              <Text raw style={{ fontFamily: t.font.family.display, fontSize: 30, color: t.color.primary }}>
                Souq
              </Text>
            </View>
            <Text raw style={{ fontSize: 11, letterSpacing: 4, color: t.color.muted, marginTop: 2 }}>
              by TRIOVATE
            </Text>
          </View>
        </View>
        <ThemeToggle />
      </View>

      {/* Headline + subtitle */}
      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: t.font.family.display, fontSize: t.font.size.display, color: t.color.ink, lineHeight: 34 }}>
          Find Talent. Build Futures.
        </Text>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: 23 }}>
          The smart recruitment platform connecting talent with the right opportunities across MENA.
        </Text>
      </View>

      {/* Role cards */}
      <View style={{ gap: 14 }}>
        <RoleCard
          icon="person"
          circleColor={t.color.primary}
          title="For Job Seekers"
          body="Find the right opportunity for your future."
          onPress={() => choose("job_seeker")}
        />
        <RoleCard
          icon="briefcase"
          circleColor={t.color.accent}
          title="For Employers"
          body="Find, hire and manage the right talent."
          onPress={() => choose("employer")}
        />
      </View>

    </Screen>
  );
}
