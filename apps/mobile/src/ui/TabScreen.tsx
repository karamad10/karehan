import { type ReactNode, type RefObject } from "react";
import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme/useTheme";
import { PageTitle } from "./PageTitle";
import { NotificationBellButton } from "../notifications/NotificationBellButton";

// The standard tab-screen shell: top-safe area + a paper-backed ScrollView with
// a PageTitle header (and, by default, the notifications bell) + optional
// pull-to-refresh. Replaces the SafeAreaView+ScrollView+PageTitle boilerplate
// repeated across screens. Pass `notifTo` for the bell, or `headerRight` to
// override it.
export function TabScreen({
  title,
  eyebrow,
  notifTo,
  headerRight,
  refreshing,
  onRefresh,
  gap = "md",
  scrollRef,
  children,
}: {
  title: string;
  eyebrow?: string;
  notifTo?: string;
  headerRight?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  gap?: "sm" | "md";
  scrollRef?: RefObject<ScrollView | null>;
  children: ReactNode;
}) {
  const t = useTheme();
  const right = headerRight ?? (notifTo ? <NotificationBellButton to={notifTo} /> : undefined);
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        ref={scrollRef}
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: gap === "sm" ? t.spacing.ms : t.blockGap, paddingBottom: t.spacing.xxl }}
        refreshControl={onRefresh ? <RefreshControl tintColor={t.color.primary} refreshing={!!refreshing} onRefresh={onRefresh} /> : undefined}
      >
        <PageTitle title={title} eyebrow={eyebrow} right={right} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
