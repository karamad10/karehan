import { useCallback, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { Button, Chip, EmptyState, ErrorState, Icon, PageTitle, SegmentedControl, SkeletonList, Text, Input, JobCard } from "../../src/ui";
import { useCvMatchEnabled } from "../../src/lib/useAppSettings";
import { HeaderActions } from "../../src/ui/HeaderActions";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useJobFeed } from "../../src/jobs/useJobFeed";
import { useRecommendedJobFeed } from "../../src/jobs/useRecommendedJobFeed";
import { useBookmarks } from "../../src/jobs/useBookmarks";
import { useJobFilters } from "../../src/jobs/JobFiltersContext";
import { useSavedSearches, savedSearchToFilters, type SavedSearch } from "../../src/jobs/useSavedSearches";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { jobMatchScore } from "@talentsouq/shared";
import { errorText } from "../../src/lib/userError";

export default function JobsFeed() {
  const t = useTheme();
  const router = useRouter();
  const i18n = useI18n();
  const { filters, setFilters } = useJobFilters();
  const { view, q } = useLocalSearchParams<{ view?: string; q?: string }>();
  const [keyword, setKeyword] = useState("");
  const [mode, setMode] = useState<"browse" | "saved">(view === "saved" ? "saved" : "browse");
  // The Jobs tab stays mounted, so the useState initializer above only runs
  // once. When the home "Saved" shortcut re-navigates here with view=saved, sync
  // the mode on focus so Saved opens in a single tap (audit #11).
  //
  // The param is cleared once it has been applied. It lives on the tab route
  // until something replaces it, so leaving it set meant every later visit to
  // the Jobs tab — long after the shortcut was used — snapped back to Saved and
  // undid the user's own choice of Browse.
  useFocusEffect(
    useCallback(() => {
      if (view !== "saved") return;
      setMode("saved");
      router.setParams({ view: undefined });
    }, [view, router]),
  );
  // `?q=` searches for a term on arrival — how the TalentAI tab's skill-demand
  // card sends you to "the roles asking for React". Cleared once applied, for
  // the same reason `view` is: it must not re-apply itself on every later visit
  // and overwrite whatever the user has since typed.
  useFocusEffect(
    useCallback(() => {
      if (!q) return;
      setKeyword(q);
      setMode("browse");
      router.setParams({ q: undefined });
    }, [q, router]),
  );
  const bookmarks = useBookmarks();
  const savedSearches = useSavedSearches();
  const { isBookmarked, toggle } = bookmarks;
  const seekerProfile = useSeekerProfile();
  const seekerSkillNames = (seekerProfile.data?.skills ?? []).map((s: any) => s.name).filter(Boolean);
  const seekerLocation = seekerProfile.data?.seeker?.location ?? null;
  const activeCount = Object.values(filters).filter((v) => v !== undefined).length;
  const isDefaultFeed = activeCount === 0 && !keyword.trim();
  const recommended = useRecommendedJobFeed({ enabled: isDefaultFeed });
  const filtered = useJobFeed({ ...filters, keyword }, { enabled: !isDefaultFeed });
  const feedData = isDefaultFeed ? recommended.data : filtered.data?.pages.flat();
  const feedLoading = isDefaultFeed ? recommended.isLoading : filtered.isLoading;
  const data = mode === "saved" ? bookmarks.data : feedData;
  const isLoading = mode === "saved" ? bookmarks.isLoading : feedLoading;
  const isError = mode === "saved" ? bookmarks.isError : isDefaultFeed ? recommended.isError : filtered.isError;
  const isFetchingNextPage = !isDefaultFeed && mode === "browse" && filtered.isFetchingNextPage;
  const refetch = () => {
    if (mode === "saved") bookmarks.refetch();
    else if (isDefaultFeed) recommended.refetch();
    else filtered.refetch();
  };
  const canSaveSearch = !!keyword.trim() || activeCount > 0;
  const onSaveSearch = async () => {
    const firstSelection = filters.categories?.[0] || filters.employmentTypes?.[0] || filters.locationModes?.[0];
    const selectedCount = (filters.categories?.length ?? 0)
      + (filters.employmentTypes?.length ?? 0)
      + (filters.locationModes?.length ?? 0);
    const label =
      keyword.trim() || (firstSelection ? `${firstSelection}${selectedCount > 1 ? ` +${selectedCount - 1}` : ""}` : "All jobs");
    try {
      await savedSearches.create({ label, keyword, filters });
      Alert.alert(i18n.t("Alert saved"), i18n.t("We'll notify you when matching jobs are posted."));
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save"), errorText(e, i18n.t));
    }
  };
  const applySaved = (s: SavedSearch) => {
    const next = savedSearchToFilters(s);
    setKeyword(next.keyword);
    setFilters(next.filters);
    setMode("browse");
  };
  const cvMatch = useCvMatchEnabled();
  const header = (
    <View style={{ gap: t.spacing.sm, marginBottom: t.spacing.sm }}>
      <PageTitle title="Find your next role" eyebrow="Discover" right={<HeaderActions messagesTo="/(seeker)/messages" notifTo="/(seeker)/notifications" />} />
      <SegmentedControl
        value={mode}
        onChange={setMode}
        options={[
          { value: "browse", label: "Browse" },
          {
            value: "saved",
            label: (bookmarks.data ?? []).length
              ? i18n.t("Saved ({count})", { count: (bookmarks.data ?? []).length })
              : "Saved",
          },
        ]}
      />
      {mode === "browse" ? (
        <>
          <Input
            testID="jobs-search"
            label="Search jobs"
            icon="search"
            placeholder="Job title, company or keyword"
            value={keyword}
            onChangeText={setKeyword}
            autoCapitalize="none"
            returnKeyType="search"
          />
          {cvMatch ? (
            <Button label="Match my CV" icon="ai" variant="secondary" size="sm" onPress={() => router.push("/(seeker)/cv-match")} />
          ) : null}
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", gap: 5 }}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 5 }}>
              <Icon name="filter" size={t.icon.xs} color={t.color.primary} />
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
            {canSaveSearch ? (
              <Pressable
                accessibilityRole="button"
                onPress={onSaveSearch}
                disabled={savedSearches.isSaving}
                hitSlop={t.spacing.ms}
                style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.xs, minHeight: t.tap }}
              >
                <Icon name="bell" size={t.icon.xs} color={t.color.primary} />
                <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                  Save search
                </Text>
              </Pressable>
            ) : null}
          </View>
        </>
      ) : null}
      {savedSearches.data.length ? (
        <View style={{ gap: t.spacing.sm }}>
          <Text style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted, fontFamily: t.font.family.uiBold }}>
            {i18n.t("Job alerts")}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: t.spacing.xs }}>
            {savedSearches.data.map((s) => (
              <Chip
                key={s.id}
                label={s.label}
                selected={false}
                onPress={() => applySaved(s)}
                onRemove={() => savedSearches.remove(s.id)}
              />
            ))}
          </View>
        </View>
      ) : null}
      {mode === "browse" && isDefaultFeed && !isLoading && (data ?? []).length > 0 ? (
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          Recommended for you
        </Text>
      ) : null}
    </View>
  );

  const empty = isLoading ? (
    <SkeletonList count={3} />
  ) : isError ? (
    <ErrorState onRetry={refetch} />
  ) : mode === "saved" ? (
    <EmptyState icon="bookmark" title="No saved jobs" body="Tap the bookmark on any job to keep it here." />
  ) : (
    <EmptyState
      icon="briefcase"
      title={isDefaultFeed ? "No active jobs yet" : "No matches"}
      body={isDefaultFeed ? "New roles will appear here as soon as they are posted." : "Try different keywords or clear your filters."}
    />
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <Animated.FlatList
        itemLayoutAnimation={LinearTransition.springify().mass(0.5).damping(18).stiffness(160)}
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.sm }}
        data={(data ?? []) as any[]}
        keyExtractor={(j) => j.id}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          isFetchingNextPage
            ? <ActivityIndicator color={t.color.primary} style={{ paddingVertical: t.spacing.md }} />
            : null
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        // No `removeClippedSubviews`: on Android it detaches rows that scrolled
        // out of view and regularly fails to re-attach them, leaving blank cards
        // or an entirely white list. Combined with the reanimated
        // `itemLayoutAnimation` above — which animates those same rows — it was
        // the worst offender in the app.
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={9}
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (!isDefaultFeed && filtered.hasNextPage && !filtered.isFetchingNextPage) {
            filtered.fetchNextPage();
          }
        }}
        refreshControl={
          <RefreshControl
            tintColor={t.color.primary}
            refreshing={recommended.isRefetching || filtered.isRefetching || bookmarks.isRefetching}
            onRefresh={refetch}
          />
        }
        renderItem={({ item: j }) => (
          <JobCard
            job={j}
            company={j.company}
            bookmarked={isBookmarked(j.id)}
            match={jobMatchScore({ jobSkillIds: j.skillNames, seekerSkillIds: seekerSkillNames, jobLocationText: j.location_text, seekerLocation })}
            onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: j.id } })}
            onBookmark={() => { void toggle(j); }}
          />
        )}
      />
    </SafeAreaView>
  );
}
