import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { EmptyState, Text, JobCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useBookmarks } from "../../src/jobs/useBookmarks";

export default function Saved() {
  const t = useTheme(); const router = useRouter();
  const { data, isLoading, isBookmarked, toggle } = useBookmarks();
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}>
      {isLoading ? <Text>Loading…</Text> : null}
      {(data ?? []).map((j: any) => (
        <JobCard key={j.id} job={j} company={j.company} bookmarked={isBookmarked(j.id)}
          onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: j.id } })} onBookmark={() => toggle(j.id)} />
      ))}
      {!isLoading && (data ?? []).length === 0 ? <EmptyState icon="bookmark" title="No saved jobs" body="Tap the bookmark on any job to keep it here." /> : null}
    </ScrollView>
  );
}
