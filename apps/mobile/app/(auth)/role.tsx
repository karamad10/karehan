import { View } from "react-native";
import { useRouter } from "expo-router";
import { Screen, Display, Text, Card, Icon } from "../../src/ui";
import type { IconName } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import type { SignupRole } from "@talentsouq/shared";
import { useI18n } from "../../src/i18n/useI18n";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

function RoleCard({ icon, title, body, onPress }: { icon: IconName; title: string; body: string; onPress: () => void }) {
  const theme = useTheme();
  const { isRTL } = useI18n();
  return (
    <Card onPress={onPress}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: theme.spacing.md }}>
        <View
          style={{
            width: 56,
            height: 56,
            borderRadius: 28,
            backgroundColor: theme.color.primaryTint,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={icon} size={26} color={theme.color.primaryDeep} />
        </View>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={{ fontFamily: theme.font.family.uiBold, fontSize: theme.font.size.title }}>{title}</Text>
          <Text style={{ color: theme.color.muted, fontSize: theme.font.size.meta }}>{body}</Text>
        </View>
        <Icon name="add" size={18} color={theme.color.primary} />
      </View>
    </Card>
  );
}

export default function RoleScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { t } = useI18n();
  const choose = (role: SignupRole) =>
    router.push({ pathname: "/(auth)/sign-up", params: { role } });

  return (
    <Screen>
      <LanguageSwitcher />
      <Display style={{ fontSize: 28, letterSpacing: -0.5 }}>Welcome to TalentSouq</Display>
      <Text style={{ color: theme.color.muted }}>How will you use the app?</Text>
      <View style={{ gap: theme.spacing.md, marginTop: theme.spacing.xs }}>
        <RoleCard
          icon="person"
          title={t("I'm a Job Seeker")}
          body={t("Find roles and apply with your profile.")}
          onPress={() => choose("job_seeker")}
        />
        <RoleCard
          icon="company"
          title={t("I'm an Employer")}
          body={t("Post jobs and review applicants.")}
          onPress={() => choose("employer")}
        />
      </View>
    </Screen>
  );
}
