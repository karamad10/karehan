import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { greetingLabel } from "../../src/lib/greeting";
import { useDashboardSummary } from "../../src/employer/useDashboardSummary";
import { EmployerDashboard } from "../../src/employer/EmployerDashboard";

export default function EmployerHome() {
  const t = useTheme();
  const { greeting, isRefetching, refetch } = useDashboardSummary();

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle
          title={greetingLabel(greeting)}
          eyebrow="Welcome"
          right={
            <HeaderActions
              messagesTo="/(employer)/messages"
              feedTo="/(employer)/feed"
              notifTo="/(employer)/notifications"
            />
          }
        />
        <EmployerDashboard />
      </ScrollView>
    </SafeAreaView>
  );
}
