import { useRouter } from "expo-router";
import { Screen, Text, Button } from "../../src/ui";
import type { SignupRole } from "@karehan/shared";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

export default function RoleScreen() {
  const router = useRouter();
  const choose = (role: SignupRole) =>
    router.push({ pathname: "/(auth)/sign-up", params: { role } });

  return (
    <Screen>
      <LanguageSwitcher />
      <Text style={{ fontSize: 28, fontWeight: "800" }}>Welcome to Karehan</Text>
      <Text style={{ color: "#6b7280" }}>How will you use the app?</Text>
      <Button label="I'm a Job Seeker" accent="seeker" onPress={() => choose("job_seeker")} />
      <Button label="I'm an Employer" accent="employer" onPress={() => choose("employer")} />
    </Screen>
  );
}
