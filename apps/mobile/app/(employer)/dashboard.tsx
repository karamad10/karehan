import { useRouter } from "expo-router";
import { Screen, PageTitle, Text, Button, SectionCard } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { isVisibleToSeekers } from "@talentsouq/shared";

export default function Dashboard() {
  const router = useRouter();
  const { data } = useEmployerJobs();
  const active = (data ?? []).filter((j: any) => isVisibleToSeekers(j)).length;
  return (
    <Screen>
      <PageTitle title="Dashboard" eyebrow="Overview" right={<NotificationBellButton to="/(employer)/notifications" />} />
      <SectionCard label="Listings" icon="chart"><Text>{active} active job{active === 1 ? "" : "s"}</Text></SectionCard>
      <Button label="Manage jobs" icon="briefcase" onPress={() => router.push("/(employer)/jobs")} />
    </Screen>
  );
}
