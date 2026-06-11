import { Tabs } from "expo-router";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";

export default function EmployerLayout() {
  const { t } = useI18n();
  return (
    <Tabs backBehavior="history" screenOptions={{ headerRight: () => <NotificationBellButton to="/(employer)/notifications" /> }}>
      <Tabs.Screen name="dashboard" options={{ title: t("Dashboard") }} />
      <Tabs.Screen name="jobs" options={{ title: t("My Jobs") }} />
      <Tabs.Screen name="applicants" options={{ title: t("Applicants") }} />
      <Tabs.Screen name="profile" options={{ title: t("Profile") }} />
      <Tabs.Screen name="c-about" options={{ href: null }} />
      <Tabs.Screen name="c-details" options={{ href: null }} />
      <Tabs.Screen name="c-contact" options={{ href: null }} />
      <Tabs.Screen name="post-job" options={{ href: null }} />
      <Tabs.Screen name="job-applicants" options={{ href: null }} />
      <Tabs.Screen name="applicant" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="notification-settings" options={{ href: null }} />
      <Tabs.Screen name="billing" options={{ href: null }} />
    </Tabs>
  );
}
