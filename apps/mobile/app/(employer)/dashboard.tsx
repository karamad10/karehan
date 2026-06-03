import { useRouter } from "expo-router";
import { Screen, Display, Text, Button, SectionCard } from "../../src/ui";
import { useEmployerJobs } from "../../src/jobs/useEmployerJobs";
import { isVisibleToSeekers } from "@karehan/shared";

export default function Dashboard() {
  const router = useRouter();
  const { data } = useEmployerJobs();
  const active = (data ?? []).filter((j: any) => isVisibleToSeekers(j)).length;
  return (
    <Screen>
      <Display style={{ fontSize: 24 }}>Dashboard</Display>
      <SectionCard label="Listings"><Text>{active} active job{active === 1 ? "" : "s"}</Text></SectionCard>
      <Button label="Manage jobs" accent="employer" onPress={() => router.push("/(employer)/jobs")} />
    </Screen>
  );
}
