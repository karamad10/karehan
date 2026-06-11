import { Tabs } from "expo-router";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";
import { tokens } from "../../src/theme/tokens";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";

export default function EmployerLayout() {
  const { t } = useI18n();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerRight: () => <NotificationBellButton to="/(employer)/notifications" />,
        tabBarActiveTintColor: tokens.color.employer,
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
        name="dashboard"
        options={{
          title: t("Dashboard"),
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon symbol={tabSymbols.dashboard} color={color} focused={focused} size={size} />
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
        name="jobs"
        options={{
          title: t("My Jobs"),
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon symbol={tabSymbols.jobs} color={color} focused={focused} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="applicants"
        options={{
          title: t("Applicants"),
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon symbol={tabSymbols.applicants} color={color} focused={focused} size={size} />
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
      <Tabs.Screen name="c-about" options={{ href: null }} />
      <Tabs.Screen name="c-details" options={{ href: null }} />
      <Tabs.Screen name="c-contact" options={{ href: null }} />
      <Tabs.Screen name="post-job" options={{ href: null }} />
      <Tabs.Screen name="job-applicants" options={{ href: null }} />
      <Tabs.Screen name="applicant" options={{ href: null }} />
      <Tabs.Screen name="message-thread" options={{ href: null }} />
      <Tabs.Screen name="notifications" options={{ href: null }} />
      <Tabs.Screen name="notification-settings" options={{ href: null }} />
      <Tabs.Screen name="billing" options={{ href: null }} />
    </Tabs>
  );
}
