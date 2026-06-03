import { Tabs } from "expo-router";
import { NotificationBell } from "../../src/ui/NotificationBell";

export default function EmployerLayout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <NotificationBell unread={0} /> }}>
      <Tabs.Screen name="dashboard" options={{ title: "Dashboard" }} />
      <Tabs.Screen name="jobs" options={{ title: "My Jobs" }} />
      <Tabs.Screen name="applicants" options={{ title: "Applicants" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      <Tabs.Screen name="c-about" options={{ href: null }} />
      <Tabs.Screen name="c-details" options={{ href: null }} />
      <Tabs.Screen name="c-contact" options={{ href: null }} />
      <Tabs.Screen name="post-job" options={{ href: null }} />
      <Tabs.Screen name="job-applicants" options={{ href: null }} />
      <Tabs.Screen name="applicant" options={{ href: null }} />
    </Tabs>
  );
}
