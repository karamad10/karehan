import { RefreshControl, ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { EmptyState, ErrorState, SkeletonList, JobCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useBookmarks } from "../../src/jobs/useBookmarks";

export default function Saved() {
  const t = useTheme(); const router = useRouter();
  const { data, isLoading, isError, isRefetching, refetch, isBookmarked, toggle } = useBookmarks();
  return (
    <ScrollView style={{ backgroundColor: t.color.paper }} contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }} refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}>
      {isLoading ? <SkeletonList count={3} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
      {(data ?? []).map((j: any) => (
        <JobCard key={j.id} job={j} company={j.company} bookmarked={isBookmarked(j.id)}
          onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: j.id } })} onBookmark={() => toggle(j.id)} />
      ))}
      {!isLoading && !isError && (data ?? []).length === 0 ? <EmptyState icon="bookmark" title="No saved jobs" body="Tap the bookmark on any job to keep it here." /> : null}
    </ScrollView>
  );
}
