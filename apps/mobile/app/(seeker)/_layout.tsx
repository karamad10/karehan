import { Tabs } from "expo-router";
import { NotificationBell } from "../../src/ui/NotificationBell";

export default function SeekerLayout() {
  return (
    <Tabs screenOptions={{ headerRight: () => <NotificationBell unread={0} /> }}>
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
    </Tabs>
  );
}
