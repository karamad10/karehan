import { Tabs } from "expo-router";
import { CandidateFiltersProvider } from "../../src/invites/CandidateFiltersContext";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { useMessagesRealtime, useUnreadMessageCount } from "../../src/messages/useMessages";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";
import { TabBar } from "../../src/ui/TabBar";

function EmployerTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  useMessagesRealtime();
  const unread = useUnreadMessageCount();
  return (
    <CandidateFiltersProvider>
    <Tabs
      backBehavior="history"
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        animation: "shift",
        headerRight: () => <NotificationBellButton to="/(employer)/notifications" />,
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
      {/* Dashboard is no longer a tab. It is an 18-line screen showing one stat
          and a button to the adjacent Jobs tab, and it was consuming a seventh
          of the bar — which is what forced "Applicants" and "Dashboard" to
          truncate at 11px. Still reachable; nothing was deleted. */}
      <Tabs.Screen name="dashboard" options={{ href: null, title: t("Dashboard") }} />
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
        name="jobs"
        options={{
          title: t("My Jobs"),
          headerShown: false,
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon symbol={tabSymbols.jobs} color={color} focused={focused} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="applicants"
        options={{
          title: t("Applicants"),
          headerShown: false,
          tabBarIcon: ({ color, focused, size }) => (
            <TabIcon symbol={tabSymbols.applicants} color={color} focused={focused} size={size} />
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
      <Tabs.Screen name="c-about" options={{ href: null, title: t("About company") }} />
      <Tabs.Screen name="c-details" options={{ href: null, title: t("Company details") }} />
      <Tabs.Screen name="c-contact" options={{ href: null, title: t("Contact") }} />
      <Tabs.Screen name="post-job" options={{ href: null, title: t("Post a job") }} />
      <Tabs.Screen name="job-applicants" options={{ href: null, title: t("Applicants") }} />
      <Tabs.Screen name="applicant" options={{ href: null, title: t("Applicant") }} />
      <Tabs.Screen name="message-thread" options={{ href: null, title: t("Conversation") }} />
      <Tabs.Screen name="notifications" options={{ href: null, title: t("Notifications") }} />
      <Tabs.Screen name="notification-settings" options={{ href: null, title: t("Notification settings") }} />
      <Tabs.Screen name="billing" options={{ href: null, title: t("Billing") }} />
      <Tabs.Screen name="credits" options={{ href: null, title: t("Subscription & credits") }} />
      <Tabs.Screen name="ats" options={{ href: null, title: t("Pipeline") }} />
      <Tabs.Screen name="interviews" options={{ href: null, title: t("Interview center") }} />
      <Tabs.Screen name="members" options={{ href: null, title: t("Users & permissions") }} />
      <Tabs.Screen name="assessments" options={{ href: null, title: t("Assessment center") }} />
      <Tabs.Screen name="branding" options={{ href: null, title: t("Employer branding") }} />
      <Tabs.Screen name="folders" options={{ href: null, title: t("CV folders") }} />
      <Tabs.Screen name="find-candidates" options={{ href: null, title: t("Find candidates") }} />
      <Tabs.Screen name="candidate-filters" options={{ href: null, title: t("Candidate filters") }} />
      <Tabs.Screen name="user" options={{ href: null, title: t("Profile") }} />
      <Tabs.Screen name="follows-list" options={{ href: null, title: t("Connections") }} />
      <Tabs.Screen name="company-setup" options={{ href: null, title: t("Complete your company") }} />
      <Tabs.Screen name="companion-setup" options={{ href: null, title: t("AI job companion") }} />
      <Tabs.Screen name="my-posts" options={{ href: null, title: t("My Posts") }} />
      <Tabs.Screen name="about" options={{ href: null, title: t("About TalentSouq") }} />
    </Tabs>
    </CandidateFiltersProvider>
  );
}

export default function EmployerLayout() {
  return (
    <EmployerTabs />
  );
}
