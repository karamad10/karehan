import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ReactNode } from "react";
import { Tabs, type ErrorBoundaryProps } from "expo-router";
import { JobFiltersProvider } from "../../src/jobs/JobFiltersContext";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { TopBar } from "../../src/ui/TopBar";
import { BackButton } from "../../src/ui/BackButton";
import { useI18n } from "../../src/i18n/useI18n";
import { useTheme } from "../../src/theme/useTheme";
import { useMessagesRealtime } from "../../src/messages/useMessages";
import { TabIcon, tabSymbols } from "../../src/ui/TabIcon";
import { TabBar } from "../../src/ui/TabBar";
import { AppErrorBoundary, ErrorFallback } from "../../src/ui/AppErrorBoundary";


/**
 * Wraps every screen in this navigator in its own error boundary.
 *
 * A boundary on the layout would work too, but it would take the tab bar down
 * with the crashed screen. Per-screen, a crash in (say) the conversation view
 * leaves the tabs intact and offers a retry in place of the content — instead
 * of the blank white page a release build shows when a render throws.
 */
const screenLayout = ({ children }: { children: ReactNode }) => (
  <AppErrorBoundary scope="seeker">{children}</AppErrorBoundary>
);

/** Catches a throw in the layout itself, above the per-screen boundaries. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  return <ErrorFallback title="Something went wrong" error={error} onRetry={retry} />;
}

function SeekerTabs() {
  const { t } = useI18n();
  const theme = useTheme();
  // Screens that draw their own header (PageTitle / FormLayout) hide the
  // native one, so their title sits exactly where a tab's title sits.
  const insets = useSafeAreaInsets();
  const ownHeader = { href: null, headerShown: false } as const;
  useMessagesRealtime();
  return (
    <JobFiltersProvider>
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
          header: () => <TopBar base="/(seeker)" />,
          headerTitle: "",
          headerLeft: () => <BackButton />,
          headerRight: () => <HeaderActions messagesTo="/(seeker)/messages" notifTo="/(seeker)/notifications" compact />,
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
        <Tabs.Screen name="p-about" options={{ ...ownHeader, title: t("About you") }} />
        <Tabs.Screen name="p-experience" options={{ ...ownHeader, title: t("Experience") }} />
        <Tabs.Screen name="p-education" options={{ ...ownHeader, title: t("Education") }} />
        <Tabs.Screen name="p-skills" options={{ ...ownHeader, title: t("Skills") }} />
        <Tabs.Screen name="p-details" options={{ ...ownHeader, title: t("Details") }} />
        <Tabs.Screen name="p-links" options={{ ...ownHeader, title: t("Links") }} />
        <Tabs.Screen name="my-posts" options={{ ...ownHeader, title: t("My Posts") }} />
        <Tabs.Screen name="cv-view" options={{ href: null, title: t("CV") }} />
        <Tabs.Screen name="job-filters" options={{ href: null, title: t("Filters") }} />
        <Tabs.Screen name="job-detail" options={{ href: null, title: t("Job") }} />
        <Tabs.Screen name="apply" options={{ href: null, title: t("Apply") }} />
        {/* Messages is no longer a tab. Six tabs truncated every label at
            11px, and messaging is a place you enter from a notification or a
            profile rather than one you switch between. It now sits beside the
            bell in the header, badge and all. Still reachable; nothing was
            deleted. */}
        <Tabs.Screen name="messages" options={{ href: null, headerShown: false, title: t("Messages") }} />
        {/* Feed is reached from Home's header icon, next to Messages — not a
            seventh tab. */}
        <Tabs.Screen name="feed" options={{ href: null, headerShown: false, title: t("Feed") }} />
        <Tabs.Screen name="message-thread" options={{ href: null, title: t("Conversation") }} />
        <Tabs.Screen name="notifications" options={{ href: null, headerShown: false, title: t("Notifications") }} />
        <Tabs.Screen name="notification-settings" options={{ href: null, title: t("Notification settings") }} />
        <Tabs.Screen name="blocked-users" options={{ href: null, title: t("Blocked users") }} />
        <Tabs.Screen name="invites" options={{ ...ownHeader, title: t("Invitations") }} />
        <Tabs.Screen name="profile-setup" options={{ href: null, title: t("Complete your profile") }} />
        <Tabs.Screen name="companion-setup" options={{ href: null, title: t("AI job companion") }} />
        <Tabs.Screen name="cv-match" options={{ ...ownHeader, title: t("Match my CV") }} />
        <Tabs.Screen name="cv-import" options={{ ...ownHeader, title: t("Fill your profile from your CV") }} />
        <Tabs.Screen name="cv-preview" options={{ ...ownHeader, title: t("Your CV") }} />
        <Tabs.Screen name="user" options={{ href: null, title: t("Profile") }} />
        <Tabs.Screen name="follows-list" options={{ href: null, title: t("Connections") }} />
        <Tabs.Screen name="about" options={{ href: null, title: t("About TalentSouq") }} />
      </Tabs>
    </JobFiltersProvider>
  );
}

export default function SeekerLayout() {
  return (
    <SeekerTabs />
  );
}
