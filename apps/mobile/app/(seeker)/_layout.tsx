import { Tabs } from "expo-router";
import { JobFiltersProvider } from "../../src/jobs/JobFiltersContext";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";
import { tokens } from "../../src/theme/tokens";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";

export default function SeekerLayout() {
  const { t } = useI18n();
  return (
    <JobFiltersProvider>
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerRight: () => <NotificationBellButton to="/(seeker)/notifications" />,
          tabBarActiveTintColor: tokens.color.seeker,
          tabBarInactiveTintColor: tokens.color.muted,
          tabBarLabelStyle: { fontFamily: tokens.font.family.uiBold, fontSize: 11 },
          tabBarStyle: { borderTopColor: tokens.color.line },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: t("Home"),
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.home} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="jobs"
          options={{
            title: t("Jobs"),
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.jobs} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: t("Messages"),
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.messages} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="applications"
          options={{
            title: t("Applications"),
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.applications} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t("Profile"),
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.profile} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen name="p-about" options={{ href: null }} />
        <Tabs.Screen name="p-experience" options={{ href: null }} />
        <Tabs.Screen name="p-education" options={{ href: null }} />
        <Tabs.Screen name="p-skills" options={{ href: null }} />
        <Tabs.Screen name="p-links" options={{ href: null }} />
        <Tabs.Screen name="cv-view" options={{ href: null }} />
        <Tabs.Screen name="job-filters" options={{ href: null }} />
        <Tabs.Screen name="job-detail" options={{ href: null }} />
        <Tabs.Screen name="apply" options={{ href: null }} />
        <Tabs.Screen name="saved" options={{ href: null }} />
        <Tabs.Screen name="message-thread" options={{ href: null }} />
        <Tabs.Screen name="notifications" options={{ href: null }} />
        <Tabs.Screen name="notification-settings" options={{ href: null }} />
      </Tabs>
    </JobFiltersProvider>
  );
}
