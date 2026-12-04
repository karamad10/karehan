import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { PageTitle } from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { greetingWithName } from "../../src/lib/greeting";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../../src/lib/supabase";
import { useAuth } from "../../src/auth/useAuth";
import { useI18n } from "../../src/i18n/useI18n";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useDashboardSummary } from "../../src/employer/useDashboardSummary";
import { EmployerDashboard } from "../../src/employer/EmployerDashboard";

export default function EmployerHome() {
  const t = useTheme();
  const { isRefetching, refetch } = useDashboardSummary();
  const { t: tr } = useI18n();
  const { userId } = useAuth();
  const company = useEmployerProfile();
  // The person's first name; the company's name when they never gave one.
  const me = useQuery({
    queryKey: ["my-name", userId],
    enabled: !!userId,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("full_name").eq("id", userId!).maybeSingle();
      return data?.full_name ?? null;
    },
  });
  const name = me.data ?? (company.data?.company_name as string | undefined) ?? null;

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
      >
        <PageTitle
          title={greetingWithName(tr, name)}
          singleLine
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
