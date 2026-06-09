import { Tabs } from "expo-router";
import { JobFiltersProvider } from "../../src/jobs/JobFiltersContext";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";

export default function SeekerLayout() {
  return (
    <JobFiltersProvider>
      <Tabs screenOptions={{ headerRight: () => <NotificationBellButton to="/(seeker)/notifications" /> }}>
        <Tabs.Screen name="jobs" options={{ title: "Jobs" }} />
        <Tabs.Screen name="saved" options={{ title: "Saved" }} />
        <Tabs.Screen name="applications" options={{ title: "Applications" }} />
        <Tabs.Screen name="profile" options={{ title: "Profile" }} />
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
        <Tabs.Screen name="conversation" options={{ href: null }} />
      </Tabs>
    </JobFiltersProvider>
  );
}
