import { RefreshControl, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageTitle } from "../../src/ui";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { greetingLabel } from "../../src/lib/greeting";
import { SeekerDashboard } from "../../src/home/SeekerDashboard";

export default function SeekerHome() {
  const t = useTheme();
  const qc = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await qc.refetchQueries({ type: "active" });
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xxl }}
        refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={refreshing} onRefresh={refresh} />}
      >
        <PageTitle
          title={greetingLabel()}
          eyebrow="Welcome"
          right={
            <HeaderActions
              messagesTo="/(seeker)/messages"
              feedTo="/(seeker)/feed"
              notifTo="/(seeker)/notifications"
            />
          }
        />
        <SeekerDashboard />
      </ScrollView>
    </SafeAreaView>
  );
}
