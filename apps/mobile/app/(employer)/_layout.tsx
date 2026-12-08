import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactNode } from "react";
import { Tabs, type ErrorBoundaryProps } from "expo-router";
import { CandidateFiltersProvider } from "../../src/invites/CandidateFiltersContext";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { TopBar } from "../../src/ui/TopBar";
import { BackButton } from "../../src/ui/BackButton";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { useMessagesRealtime } from "../../src/messages/useMessages";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";
import { TabBar } from "../../src/ui/TabBar";
import { AppErrorBoundary, ErrorFallback } from "../../src/ui/AppErrorBoundary";
import { useSubscription } from "../../src/billing/useSubscription";


/**
 * Wraps every screen in this navigator in its own error boundary.
 *
 * A boundary on the layout would work too, but it would take the tab bar down
 * with the crashed screen. Per-screen, a crash in (say) the conversation view
 * leaves the tabs intact and offers a retry in place of the content — instead
 * of the blank white page a release build shows when a render throws.
 */
const screenLayout = ({ children }: { children: ReactNode }) => (
  <AppErrorBoundary scope="employer">{children}</AppErrorBoundary>
);

/** Catches a throw in the layout itself, above the per-screen boundaries. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback title="Something went wrong" error={error} onRetry={retry} />;
}

function EmployerTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  // Screens that draw their own header (PageTitle / FormLayout) hide the
  // native one, so their title sits exactly where a tab's title sits.
  const insets = useSafeAreaInsets();
  const ownHeader = { href: null, headerShown: false } as const;
  const ownHeaderInset = { href: null, headerShown: false, sceneStyle: { paddingTop: insets.top, backgroundColor: theme.color.paper } } as const;
  const { canPostJobs } = useSubscription();
  useMessagesRealtime();
  return (
    <CandidateFiltersProvider>
    <Tabs
      backBehavior="history"
      screenLayout={screenLayout}
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{
        // "shift" is @react-navigation/bottom-tabs' animated tab-content
        // transition. It has a long-standing, still-open bug (react-navigation
        // #12755, react-native-screens #3824, expo #39514): it drives the
        // outgoing/incoming screen's visibility off an Animated/Reanimated
        // value instead of plain state, and that value can get stuck at 0 —
        // most often on iOS, most often when a tab is reached by
        // `router.push`/`navigate` rather than a direct tab-bar press (e.g.
        // Home's "In progress" stat tile pushing into Applications). The
        // result is a fully blank tab with a perfectly normal, correctly
        // highlighted tab bar, because nothing threw — the content view is
        // just invisible. No animation config here removes the whole bug
        // class rather than papering over one trigger of it.
        animation: "none",
        // Every pushed screen renders its own <PageTitle>, so a native header
        // title just repeats it one line above at a smaller size. The header
        // keeps the back action and the header actions only.
        // Pushed screens without a title of their own get the slim TopBar (Back
          // and the header icons) instead of the taller native bar.
          header: () => <TopBar base="/(employer)" />,
          headerTitle: "",
        headerLeft: () => <BackButton />,
        headerRight: () => <HeaderActions messagesTo="/(employer)/messages" notifTo="/(employer)/notifications" compact />,
        headerStyle: { backgroundColor: theme.color.paper },
        headerShadowVisible: false,
        headerTintColor: theme.color.ink,
        headerTitleStyle: { fontFamily: theme.font.family.uiBold, color: theme.color.ink },
        tabBarActiveTintColor: theme.color.primary,
        tabBarInactiveTintColor: theme.color.muted,
        tabBarLabelStyle: { fontFamily: theme.font.family.uiBold, fontSize: 11 },
        tabBarStyle: { backgroundColor: theme.tabBar.bg, borderTopColor: theme.tabBar.line },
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
      {/* Feed is reached from Home's header icon, next to Messages — not a
          seventh tab. */}
      <Tabs.Screen name="feed" options={{ href: null, headerShown: false, title: t("Feed") }} />
      {/* An individual-recruiter plan is search-and-unlock only, so the whole
          jobs surface is hidden rather than left to fail at the database. */}
      <Tabs.Screen
        name="jobs"
        options={{
          href: canPostJobs ? undefined : null,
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
          title: t("TalentAI"),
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
      <Tabs.Screen name="c-about" options={{ ...ownHeader, title: t("About company") }} />
      <Tabs.Screen name="c-details" options={{ ...ownHeader, title: t("Company details") }} />
      <Tabs.Screen name="c-contact" options={{ ...ownHeader, title: t("Contact") }} />
      <Tabs.Screen name="post-job" options={{ href: null, title: t("Post a job") }} />
      <Tabs.Screen name="job-applicants" options={{ href: null, title: t("Applicants") }} />
      <Tabs.Screen name="applicant" options={{ href: null, title: t("Applicant") }} />
      {/* Messages is no longer a tab. Six tabs truncated every label at
          11px, and messaging is a place you enter from a notification or a
          profile rather than one you switch between. It now sits beside the
          bell in the header, badge and all. Still reachable; nothing was
          deleted. */}
      <Tabs.Screen name="messages" options={{ href: null, headerShown: false, title: t("Messages") }} />
      <Tabs.Screen name="message-thread" options={{ href: null, title: t("Conversation") }} />
      <Tabs.Screen name="notifications" options={{ href: null, headerShown: false, title: t("Notifications") }} />
      <Tabs.Screen name="notification-settings" options={{ href: null, title: t("Notification settings") }} />
      <Tabs.Screen name="blocked-users" options={{ href: null, title: t("Blocked users") }} />
      <Tabs.Screen name="response-manager" options={{ ...ownHeaderInset, title: t("AI Response Manager") }} />
      <Tabs.Screen name="quick-hire" options={{ ...ownHeader, title: t("Quick Hire") }} />
      <Tabs.Screen name="billing" options={{ href: null, title: t("Billing") }} />
      <Tabs.Screen name="credits" options={{ ...ownHeader, title: t("Subscription & credits") }} />
      <Tabs.Screen name="ats" options={{ ...ownHeaderInset, title: t("Pipeline") }} />
      <Tabs.Screen name="interviews" options={{ ...ownHeaderInset, title: t("Interview center") }} />
      <Tabs.Screen name="members" options={{ ...ownHeaderInset, title: t("Users & permissions") }} />
      <Tabs.Screen name="assessments" options={{ ...ownHeaderInset, title: t("Assessment center") }} />
      <Tabs.Screen name="branding" options={{ ...ownHeaderInset, title: t("Employer branding") }} />
      <Tabs.Screen name="folders" options={{ ...ownHeaderInset, title: t("CV folders") }} />
      <Tabs.Screen name="find-candidates" options={{ ...ownHeader, title: t("Find candidates") }} />
      <Tabs.Screen name="candidate-filters" options={{ href: null, title: t("Candidate filters") }} />
      <Tabs.Screen name="user" options={{ href: null, title: t("Profile") }} />
      <Tabs.Screen name="follows-list" options={{ href: null, title: t("Connections") }} />
      <Tabs.Screen name="company-setup" options={{ href: null, title: t("Complete your company") }} />
      <Tabs.Screen name="companion-setup" options={{ href: null, title: t("AI job companion") }} />
      <Tabs.Screen name="my-posts" options={{ ...ownHeader, title: t("My Posts") }} />
      <Tabs.Screen name="command-center" options={{ ...ownHeader, title: t("Command center") }} />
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
