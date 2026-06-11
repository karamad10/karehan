import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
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
  const [mode, setMode] = useState<"browse" | "saved">("browse");
  const bookmarks = useBookmarks();
  const { isBookmarked, toggle } = bookmarks;
  const activeCount = Object.values(filters).filter((v) => v !== undefined).length;
  const isDefaultFeed = activeCount === 0 && !keyword.trim();
  const recommended = useRecommendedJobFeed({ enabled: isDefaultFeed });
  const filtered = useJobFeed({ ...filters, keyword }, { enabled: !isDefaultFeed });
  const feedData = isDefaultFeed ? recommended.data : filtered.data;
  const feedLoading = isDefaultFeed ? recommended.isLoading : filtered.isLoading;
  const data = mode === "saved" ? bookmarks.data : feedData;
  const isLoading = mode === "saved" ? bookmarks.isLoading : feedLoading;
  const modeButton = (value: "browse" | "saved", label: string) => {
    const active = mode === value;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => setMode(value)}
        style={{
          flex: 1,
          alignItems: "center",
          paddingVertical: 10,
          borderRadius: t.radius.md,
          backgroundColor: active ? t.color.emerald : "transparent",
        }}
      >
        <Text style={{ color: active ? "#fff" : t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
    >
      <Display style={{ fontSize: t.font.size.display }}>Find your next role</Display>
      <View
        style={{
          flexDirection: "row",
          backgroundColor: t.color.surface,
          borderColor: t.color.line,
          borderWidth: 1,
          borderRadius: t.radius.lg,
          padding: 4,
          gap: 4,
        }}
      >
        {modeButton("browse", "Browse")}
        {modeButton("saved", `Saved${(bookmarks.data ?? []).length ? ` (${(bookmarks.data ?? []).length})` : ""}`)}
      </View>
      {mode === "browse" ? (
        <>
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
        </>
      ) : null}
      {mode === "browse" && isDefaultFeed && !isLoading ? (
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
      {!isLoading && (data ?? []).length === 0 && mode === "browse" ? (
        <Text style={{ color: t.color.muted }}>{isDefaultFeed ? "No active jobs are available yet." : "No jobs match your search."}</Text>
      ) : null}
      {!isLoading && (data ?? []).length === 0 && mode === "saved" ? (
        <Text style={{ color: t.color.muted }}>No saved jobs yet.</Text>
      ) : null}
    </ScrollView>
  );
}
