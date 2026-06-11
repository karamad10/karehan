import { useRouter } from "expo-router";
import { Screen, Display, Text, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import type { SignupRole } from "@karehan/shared";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

export default function RoleScreen() {
  const router = useRouter();
  const theme = useTheme();
  const choose = (role: SignupRole) =>
    router.push({ pathname: "/(auth)/sign-up", params: { role } });

  return (
    <Screen>
      <LanguageSwitcher />
      <Display style={{ fontSize: 28, letterSpacing: -0.5 }}>Welcome to Karehan</Display>
      <Text style={{ color: theme.color.muted }}>How will you use the app?</Text>
      <Button label="I'm a Job Seeker" onPress={() => choose("job_seeker")} />
      <Button label="I'm an Employer" onPress={() => choose("employer")} />
    </Screen>
  );
}
