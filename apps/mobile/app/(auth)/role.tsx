import { Image, View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Text, Card, Icon } from "../../src/ui";
import type { IconName } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { ThemeToggle } from "../../src/theme/ThemeToggle";
import type { SignupRole } from "@talentsouq/shared";
import { useI18n } from "../../src/i18n/useI18n";
import { SOLO_TIER_ENABLED } from "../../src/billing/soloTier";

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
          <Icon name={icon} size={t.icon.lg} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1, gap: 3, minWidth: 0 }}>
          <Text style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, color: t.color.ink }}>
            {title}
          </Text>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: 18 }}>{body}</Text>
        </View>
        <Icon name="chevronRight" size={t.icon.md} color={t.color.muted} />
      </View>
    </Card>
  );
}

export default function RoleScreen() {
  const router = useRouter();
  const t = useTheme();
  const { isRTL } = useI18n();
  const choose = (role: SignupRole, kind?: "individual") =>
    router.push({ pathname: "/(auth)/sign-up", params: { role, ...(kind ? { kind } : {}) } });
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
            {/* The parent-brand signature (report RPT-2026-014 §10). Latin in
                both languages, so it stays raw. */}
            <Text raw style={{ fontSize: 12, letterSpacing: 0.5, color: t.color.muted, marginTop: 2 }}>
              by Triovate
            </Text>
          </View>
        </View>
        <ThemeToggle />
      </View>

      {/* Headline + subtitle */}
      <View style={{ gap: 10 }}>
        <Text style={{ fontFamily: t.font.family.display, fontSize: t.font.size.display, color: t.color.ink, lineHeight: 34 }}>
          Opportunity meets ambition.
        </Text>
        <Text style={{ color: t.color.muted, fontSize: t.font.size.body, lineHeight: 23 }}>
          The recruitment platform connecting talent in the Gulf and Syria with the teams hiring there.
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
        {/* Hidden until the solo prices exist in Stripe — see soloTier.ts. */}
        {SOLO_TIER_ENABLED ? (
          <RoleCard
            icon="search"
            circleColor={t.color.primaryDeep}
            title="For Independent Recruiters"
            body="Search and unlock candidates on a monthly plan. No company needed."
            onPress={() => choose("employer", "individual")}
          />
        ) : null}
      </View>

    </Screen>
  );
}
