import { useState } from "react";
import { ScrollView } from "react-native";
import { useRouter } from "expo-router";
import { Display, Text, Input, JobCard } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useJobFeed } from "../../src/jobs/useJobFeed";
import { useRecommendedJobFeed } from "../../src/jobs/useRecommendedJobFeed";
import { useBookmarks } from "../../src/jobs/useBookmarks";
import { useJobFilters } from "../../src/jobs/JobFiltersContext";

export default function JobsFeed() {
  const t = useTheme();
  const router = useRouter();
  const { filters } = useJobFilters();
  const [keyword, setKeyword] = useState("");
  const { isBookmarked, toggle } = useBookmarks();
  const activeCount = Object.values(filters).filter((v) => v !== undefined).length;
  const isDefaultFeed = activeCount === 0 && !keyword.trim();
  const recommended = useRecommendedJobFeed({ enabled: isDefaultFeed });
  const filtered = useJobFeed({ ...filters, keyword }, { enabled: !isDefaultFeed });
  const data = isDefaultFeed ? recommended.data : filtered.data;
  const isLoading = isDefaultFeed ? recommended.isLoading : filtered.isLoading;

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
    >
      <Display style={{ fontSize: t.font.size.display }}>Find your next role</Display>
      <Input
        label="Search title, company, keyword"
        value={keyword}
        onChangeText={setKeyword}
        autoCapitalize="none"
      />
      <Text
        onPress={() => router.push("/(seeker)/job-filters")}
        style={{
          color: t.color.emerald,
          fontSize: t.font.size.meta,
          fontFamily: t.font.family.uiBold,
        }}
      >
        ⚑ Filters{activeCount ? ` (${activeCount})` : ""}
      </Text>
      {isDefaultFeed && !isLoading ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          Recommended for you
        </Text>
      ) : null}
      {isLoading ? <Text>Loading…</Text> : null}
      {(data ?? []).map((j: any) => (
        <JobCard
          key={j.id}
          job={j}
          company={j.company}
          bookmarked={isBookmarked(j.id)}
          onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: j.id } })}
          onBookmark={() => toggle(j.id)}
        />
      ))}
      {!isLoading && (data ?? []).length === 0 ? (
        <Text style={{ color: t.color.muted }}>{isDefaultFeed ? "No active jobs are available yet." : "No jobs match your search."}</Text>
      ) : null}
    </ScrollView>
  );
}
