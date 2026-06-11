import { Tabs } from "expo-router";
import { JobFiltersProvider } from "../../src/jobs/JobFiltersContext";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";

export default function SeekerLayout() {
  const { t } = useI18n();
  return (
    <JobFiltersProvider>
      <Tabs backBehavior="history" screenOptions={{ headerRight: () => <NotificationBellButton to="/(seeker)/notifications" /> }}>
        <Tabs.Screen name="jobs" options={{ title: t("Jobs") }} />
        <Tabs.Screen name="saved" options={{ title: t("Saved") }} />
        <Tabs.Screen name="applications" options={{ title: t("Applications") }} />
        <Tabs.Screen name="profile" options={{ title: t("Profile") }} />
        <Tabs.Screen name="p-about" options={{ href: null }} />
        <Tabs.Screen name="p-experience" options={{ href: null }} />
        <Tabs.Screen name="p-education" options={{ href: null }} />
        <Tabs.Screen name="p-skills" options={{ href: null }} />
        <Tabs.Screen name="p-links" options={{ href: null }} />
        <Tabs.Screen name="cv-view" options={{ href: null }} />
        <Tabs.Screen name="job-filters" options={{ href: null }} />
        <Tabs.Screen name="job-detail" options={{ href: null }} />
        <Tabs.Screen name="apply" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="notification-settings" options={{ href: null }} />
      </Tabs>
    </JobFiltersProvider>
  );
}
