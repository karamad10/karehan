import { Tabs } from "expo-router";
import { JobFiltersProvider } from "../../src/jobs/JobFiltersContext";
import { RoleThemeProvider } from "../../src/theme/ThemeProvider";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { useMessagesRealtime, useUnreadMessageCount } from "../../src/messages/useMessages";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";
import { SageTabBar } from "../../src/ui/SageTabBar";

function SeekerTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  useMessagesRealtime();
  const unread = useUnreadMessageCount();
  return (
    <JobFiltersProvider>
      <Tabs
        backBehavior="history"
        tabBar={(props) => <SageTabBar {...props} />}
        screenOptions={{
          animation: "shift",
          headerRight: () => <NotificationBellButton to="/(seeker)/notifications" />,
          headerStyle: { backgroundColor: theme.color.paper },
          headerShadowVisible: false,
          headerTintColor: theme.color.ink,
          headerTitleStyle: { fontFamily: theme.font.family.uiBold, color: theme.color.ink },
          tabBarActiveTintColor: theme.color.primary,
          tabBarInactiveTintColor: theme.color.muted,
          tabBarLabelStyle: { fontFamily: theme.font.family.uiBold, fontSize: 11 },
          tabBarStyle: { backgroundColor: theme.color.surface, borderTopColor: theme.color.line },
          tabBarHideOnKeyboard: true,
          tabBarBadgeStyle: { backgroundColor: theme.color.primary, color: theme.color.onPrimary, fontFamily: theme.font.family.uiBold },
        }}
      >
        <Tabs.Screen
          name="home"
          options={{
            title: t("Home"),
            headerShown: false,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.home} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="jobs"
          options={{
            title: t("Jobs"),
            headerShown: false,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.jobs} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: t("Messages"),
            headerShown: false,
            tabBarBadge: unread || undefined,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.messages} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="applications"
          options={{
            title: t("Applications"),
            headerShown: false,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.applications} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="matches"
          options={{
            title: t("TalentAi"),
            headerShown: false,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.ai} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: t("Profile"),
            headerShown: false,
            tabBarIcon: ({ color, focused, size }) => (
              <TabIcon symbol={tabSymbols.profile} color={color} focused={focused} size={size} />
            ),
          }}
        />
        <Tabs.Screen name="p-about" options={{ href: null, title: t("About you") }} />
        <Tabs.Screen name="p-experience" options={{ href: null, title: t("Experience") }} />
        <Tabs.Screen name="p-education" options={{ href: null, title: t("Education") }} />
        <Tabs.Screen name="p-skills" options={{ href: null, title: t("Skills") }} />
        <Tabs.Screen name="p-details" options={{ href: null, title: t("Details") }} />
        <Tabs.Screen name="p-links" options={{ href: null, title: t("Links") }} />
        <Tabs.Screen name="my-posts" options={{ href: null, title: t("My Posts") }} />
        <Tabs.Screen name="cv-view" options={{ href: null, title: t("CV") }} />
        <Tabs.Screen name="job-filters" options={{ href: null, title: t("Filters") }} />
        <Tabs.Screen name="job-detail" options={{ href: null, title: t("Job") }} />
        <Tabs.Screen name="apply" options={{ href: null, title: t("Apply") }} />
        <Tabs.Screen name="saved" options={{ href: null, title: t("Saved jobs") }} />
        <Tabs.Screen name="message-thread" options={{ href: null, title: t("Conversation") }} />
        <Tabs.Screen name="notifications" options={{ href: null, title: t("Notifications") }} />
        <Tabs.Screen name="notification-settings" options={{ href: null, title: t("Notification settings") }} />
        <Tabs.Screen name="invites" options={{ href: null, title: t("Invitations") }} />
        <Tabs.Screen name="profile-setup" options={{ href: null, title: t("Complete your profile") }} />
        <Tabs.Screen name="companion-setup" options={{ href: null, title: t("AI job companion") }} />
        <Tabs.Screen name="user" options={{ href: null, title: t("Profile") }} />
        <Tabs.Screen name="follows-list" options={{ href: null, title: t("Connections") }} />
      </Tabs>
    </JobFiltersProvider>
  );
}

export default function SeekerLayout() {
  return (
    <RoleThemeProvider role="seeker">
      <SeekerTabs />
    </RoleThemeProvider>
  );
}
