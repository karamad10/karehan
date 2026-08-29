import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { useDashboardSummary } from "../../src/employer/useDashboardSummary";
import { EmployerDashboard } from "../../src/employer/EmployerDashboard";

/**
 * The standalone dashboard route.
 *
 * The same content now leads the employer Home tab, which is where the spec
 * puts it and where users actually reach it. This route is kept because it is
 * a real URL and costs one screen shell; it is not the primary entry point.
 */
export default function Dashboard() {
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
          title={`Good ${greeting.toLowerCase()}`}
          eyebrow="Welcome"
          right={<HeaderActions messagesTo="/(employer)/messages" notifTo="/(employer)/notifications" />}
        />
        <EmployerDashboard />
      </ScrollView>
    </SafeAreaView>
  );
}
