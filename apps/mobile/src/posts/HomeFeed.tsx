import { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, SkeletonList, Text } from "../ui";
import { HeaderActions } from "../ui/HeaderActions";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { useSubscription } from "../billing/useSubscription";
import { useStartPostMessageThread } from "../messages/useMessages";
import { usePosts } from "./usePosts";
import { useJobNews } from "./useJobNews";
import { PostRow } from "./PostRow";
import { NewsStripe } from "./NewsStripe";
import { PostComposer } from "./PostComposer";
import { HomeHero } from "../home/HomeHero";
import { ComposerPrompt } from "./ComposerPrompt";
import { useProfileIdentity } from "../profile/useProfileIdentity";
import { EmployerDashboard } from "../employer/EmployerDashboard";
import type { JobNewsItem, UserPost } from "./types";

type FeedItem =
  | { kind: "post"; post: UserPost }
  | { kind: "news"; news: JobNewsItem };

/**
 * One post, then one news item, repeating.
 *
 * The old rule was irregular — news after the 2nd post, then after every 3rd —
 * so the feed had no discernible rhythm and two unrelated content types
 * appeared at unpredictable intervals. A strict alternation makes the pattern
 * legible: you learn after two screens that news is interleaved, not random.
 *
 * Whichever list runs out first, the remainder of the other is appended rather
 * than dropped.
 */
function mixFeed(posts: UserPost[], news: JobNewsItem[]): FeedItem[] {
  const items: FeedItem[] = [];
  const max = Math.max(posts.length, news.length);
  for (let i = 0; i < max; i++) {
    if (posts[i]) items.push({ kind: "post", post: posts[i] });
    if (news[i]) items.push({ kind: "news", news: news[i] });
  }
  return items;
}

type ComposerState = null | { withPicker: boolean };

/**
 * The block above the feed: header actions, identity hero, composer.
 *
 * For employers it also carries the whole spec dashboard
 * (docs/specs/employer-mobile-app.md). That surface used to live only at
 * `/(employer)/dashboard`, which was `href: null` with nothing in the app
 * linking to it — the spec's core screen was unreachable by any tap. Rendering
 * it as this list's header puts every stat tile, funnel bubble and section CTA
 * one tap from the Home tab without adding a sixth tab, which is what pushed it
 * out of the bar in the first place.
 *
 * Memoised and given only stable props, so scrolling the list — and, since the
 * draft moved into PostComposer, typing a post — no longer re-renders it.
 */
const FeedHeader = memo(function FeedHeader({
  appRole,
  composer,
  showPremium,
  canHighlight,
  onOpenComposer,
  onOpenComposerWithPicker,
  onCloseComposer,
}: {
  appRole: "seeker" | "employer";
  composer: ComposerState;
  showPremium: boolean;
  canHighlight: boolean;
  onOpenComposer: () => void;
  onOpenComposerWithPicker: () => void;
  onCloseComposer: () => void;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const identity = useProfileIdentity();
  const base = appRole === "employer" ? "/(employer)" : "/(seeker)";
  return (
    <View
      style={{
        gap: t.spacing.md,
        paddingHorizontal: t.screenPadding,
        paddingTop: t.spacing.sm,
        paddingBottom: t.spacing.lg,
      }}
    >
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", justifyContent: isRTL ? "flex-start" : "flex-end" }}>
        <HeaderActions messagesTo={`${base}/messages`} notifTo={`${base}/notifications`} />
      </View>
      <HomeHero role={appRole} roleLabel={appRole === "employer" ? "Employer" : "Job seeker"} />
      {appRole === "employer" ? (
        <>
          <EmployerDashboard />
          {/* The dashboard is long; without a break the first post reads as a
              tenth section rather than the start of the feed. */}
          <Text
            style={{
              color: t.color.muted,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
              fontFamily: t.font.family.uiBold,
              marginTop: t.spacing.sm,
            }}
          >
            From your network
          </Text>
        </>
      ) : null}
      {composer ? (
        <PostComposer
          showPremium={showPremium}
          canHighlight={canHighlight}
          openWithPicker={composer.withPicker}
          onClose={onCloseComposer}
        />
      ) : (
        <ComposerPrompt
          name={identity.name}
          avatarUrl={identity.avatarUrl}
          onPress={onOpenComposer}
          onPickImage={onOpenComposerWithPicker}
        />
      )}
    </View>
  );
});

export function HomeFeed({ role: appRole }: { role: "seeker" | "employer" }) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { role, userId } = useAuth();
  const subscription = useSubscription();
  const posts = usePosts();
  const news = useJobNews();
  const postMessages = useStartPostMessageThread();
  // The composer used to be permanently mounted, so ~175pt of write-a-post
  // chrome sat above the feed on every visit — including for job seekers, who
  // open this screen to read, not to publish. It now starts as a one-line
  // prompt and expands on tap.
  const [composer, setComposer] = useState<ComposerState>(null);
  const canHighlight = role === "employer" && subscription.isPro;
  const showPremium = role === "employer";

  const flatPosts = useMemo(() => posts.data?.pages.flat() ?? [], [posts.data]);
  const feed = useMemo(() => mixFeed(flatPosts, news.data ?? []), [flatPosts, news.data]);

  const openComposer = useCallback(() => setComposer({ withPicker: false }), []);
  const openComposerWithPicker = useCallback(() => setComposer({ withPicker: true }), []);
  const closeComposer = useCallback(() => setComposer(null), []);

  // Row callbacks take ids, so these are allocated once for the whole list
  // rather than twice per row on every render.
  const openPostMessages = useCallback(
    async (postId: string) => {
      try {
        const threadId = await postMessages.start(postId);
        router.push({
          pathname: appRole === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread",
          params: { threadId },
        });
      } catch (error: any) {
        Alert.alert(i18n.t("Couldn't open messages"), error?.message ?? i18n.t("Please try again."));
      }
    },
    [appRole, i18n, postMessages, router],
  );

  const openAuthor = useCallback(
    (authorId: string) => {
      router.push({
        pathname: appRole === "employer" ? "/(employer)/user" : "/(seeker)/user",
        params: { id: authorId },
      });
    },
    [appRole, router],
  );

  const keyExtractor = useCallback(
    (item: FeedItem) => (item.kind === "post" ? `post-${item.post.id}` : `news-${item.news.id}`),
    [],
  );

  const renderItem = useCallback(
    ({ item }: { item: FeedItem }) =>
      item.kind === "post" ? (
        <PostRow
          post={item.post}
          canMessage={item.post.author_id !== userId}
          onMessage={openPostMessages}
          onPressAuthor={openAuthor}
        />
      ) : (
        <NewsStripe item={item.news} />
      ),
    [openAuthor, openPostMessages, userId],
  );

  const qc = useQueryClient();
  const refresh = useCallback(() => {
    // Everything currently mounted — posts, news, and (for employers) the
    // dashboard's three hooks. Keeps this screen from having to know their keys.
    qc.refetchQueries({ type: "active" });
  }, [qc]);

  const onEndReached = useCallback(() => {
    if (posts.hasNextPage && !posts.isFetchingNextPage) posts.fetchNextPage();
  }, [posts]);

  const empty = posts.isLoading ? (
    <View style={{ paddingHorizontal: t.screenPadding }}>
      <SkeletonList count={3} />
    </View>
  ) : posts.isError ? (
    <View style={{ paddingHorizontal: t.screenPadding }}>
      <ErrorState onRetry={refresh} />
    </View>
  ) : (
    <View style={{ paddingHorizontal: t.screenPadding }}>
      <EmptyState icon="news" title="No posts yet" body="Be the first to share a hiring update or career win." />
    </View>
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <FlatList
        style={{ backgroundColor: t.color.paper }}
        // No horizontal padding: rows run edge to edge and inset their own text.
        contentContainerStyle={{ paddingBottom: t.spacing.xxl }}
        data={feed}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={
          <FeedHeader
            appRole={appRole}
            composer={composer}
            showPremium={showPremium}
            canHighlight={canHighlight}
            onOpenComposer={openComposer}
            onOpenComposerWithPicker={openComposerWithPicker}
            onCloseComposer={closeComposer}
          />
        }
        ListEmptyComponent={empty}
        ListFooterComponent={
          posts.isFetchingNextPage
            ? <ActivityIndicator color={t.color.primary} style={{ paddingVertical: t.spacing.lg }} />
            : null
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        // Windowing. Without these the list mounts every row it has ever seen
        // and keeps them mounted, which is what made a long feed stutter.
        removeClippedSubviews
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        updateCellsBatchingPeriod={50}
        windowSize={9}
        onEndReachedThreshold={0.5}
        onEndReached={onEndReached}
        refreshControl={
          <RefreshControl
            tintColor={t.color.primary}
            refreshing={posts.isRefetching || news.isRefetching}
            onRefresh={refresh}
          />
        }
      />
    </SafeAreaView>
  );
}
