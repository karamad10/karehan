import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { EmptyState, Icon, PageTitle, Text, Input, JobCard } from "../../src/ui";
import { NotificationBellButton } from "../../src/notifications/NotificationBellButton";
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
          backgroundColor: active ? t.color.primary : "transparent",
        }}
      >
        <Text style={{ color: active ? t.color.onPrimary : t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.sm }}
    >
      <PageTitle title="Find your next role" right={<NotificationBellButton to="/(seeker)/notifications" />} />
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
          <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <Icon name="filter" size={14} color={t.color.primary} />
            <Text
              onPress={() => router.push("/(seeker)/job-filters")}
              style={{
                color: t.color.primary,
                fontSize: t.font.size.meta,
                fontFamily: t.font.family.uiBold,
              }}
            >
              Filters{activeCount ? ` (${activeCount})` : ""}
            </Text>
          </View>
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
        <EmptyState icon="briefcase" title={isDefaultFeed ? "No active jobs yet" : "No matches"} body={isDefaultFeed ? "New roles will appear here as soon as they are posted." : "Try different keywords or clear your filters."} />
      ) : null}
      {!isLoading && (data ?? []).length === 0 && mode === "saved" ? (
        <EmptyState icon="bookmark" title="No saved jobs" body="Tap the bookmark on any job to keep it here." />
      ) : null}
    </ScrollView>
    </SafeAreaView>
  );
}
