import { memo, useCallback, useMemo, useState } from "react";
import { ActivityIndicator, FlatList, RefreshControl, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { EmptyState, ErrorState, PageTitle, SkeletonList } from "../ui";
import { HeaderActions } from "../ui/HeaderActions";
import { useTheme } from "../theme/useTheme";
import { useAuth } from "../auth/useAuth";
import { useSubscription } from "../billing/useSubscription";
import { usePosts } from "./usePosts";
import { useJobNews } from "./useJobNews";
import { PostRow } from "./PostRow";
import { NewsStripe } from "./NewsStripe";
import { PostComposer } from "./PostComposer";
import { ComposerPrompt } from "./ComposerPrompt";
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
 * The block above the feed list: page header, then composer.
 *
 * The role dashboard used to render here too — this screen was Home. It now
 * leads its own Home screen instead, reachable one tap from Feed via the
 * header's back action, and Feed is reachable from Home via the header's
 * feed icon (see `FeedButton`). Neither surface has to carry the other's
 * content just to stay one tap away.
 *
 * Memoised and given only stable props, so scrolling the list — and, since the
 * draft moved into PostComposer, typing a post — no longer re-renders it.
 */
const FeedHeader = memo(function FeedHeader({
  composer,
  showPremium,
  canHighlight,
  onOpenComposer,
  onOpenComposerWithPicker,
  onCloseComposer,
  base,
}: {
  /** The role's route base, for the header icons. */
  base: string;
  composer: ComposerState;
  showPremium: boolean;
  canHighlight: boolean;
  onOpenComposer: () => void;
  onOpenComposerWithPicker: () => void;
  onCloseComposer: () => void;
}) {
  const t = useTheme();
  return (
    <View
      style={{
        gap: t.spacing.md,
        paddingHorizontal: t.screenPadding,
        // The tab screens' top padding, so the header lands where theirs does.
        paddingTop: t.screenPadding,
        paddingBottom: t.spacing.lg,
      }}
    >
      <PageTitle
        title="Feed"
        back
        right={<HeaderActions messagesTo={`${base}/messages`} notifTo={`${base}/notifications`} active="feed" />}
      />
      {composer ? (
        <PostComposer
          showPremium={showPremium}
          canHighlight={canHighlight}
          openWithPicker={composer.withPicker}
          onClose={onCloseComposer}
        />
      ) : (
        <ComposerPrompt onPress={onOpenComposer} onPickImage={onOpenComposerWithPicker} />
      )}
    </View>
  );
});

export function HomeFeed({ role: appRole }: { role: "seeker" | "employer" }) {
  const t = useTheme();
  const router = useRouter();
  const { role, userId } = useAuth();
  const subscription = useSubscription();
  const posts = usePosts();
  const news = useJobNews();
  // The composer used to be permanently mounted, so ~175pt of write-a-post
  // chrome sat above the feed on every visit — including for job seekers, who
  // open this screen to read, not to publish. It now starts as a one-line
  // prompt and expands on tap.
  const [composer, setComposer] = useState<ComposerState>(null);
  // Highlighting a post is the feed's version of a featured listing, so it
  // follows the same tier rule: Premium only (bundle spec 1.2 puts Basic on
  // "standard listing visibility (non-featured/non-boosted)").
  const canHighlight = role === "employer" && subscription.canFeatureListings;
  const showPremium = role === "employer";

  const flatPosts = useMemo(() => posts.data?.pages.flat() ?? [], [posts.data]);
  const feed = useMemo(() => mixFeed(flatPosts, news.data ?? []), [flatPosts, news.data]);

  const openComposer = useCallback(() => setComposer({ withPicker: false }), []);
  const openComposerWithPicker = useCallback(() => setComposer({ withPicker: true }), []);
  const closeComposer = useCallback(() => setComposer(null), []);

  // Row callbacks take ids, so these are allocated once for the whole list
  // rather than twice per row on every render.
  // Opens the conversation about a post. Deliberately does NOT create the
  // thread: it used to await an RPC before navigating, which left the user
  // looking at an unchanged screen for the length of a round-trip and created a
  // permanent empty conversation in two inboxes even if they never typed
  // anything. The thread screen creates it on the first send instead.
  const openPostMessages = useCallback(
    (postId: string, authorName?: string | null) => {
      router.push({
        pathname: appRole === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread",
        params: { postId, title: authorName ?? undefined },
      });
    },
    [appRole, router],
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
            base={appRole === "employer" ? "/(employer)" : "/(seeker)"}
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
        //
        // `removeClippedSubviews` is deliberately NOT among them. It is the one
        // windowing flag that changes what is *attached* rather than what is
        // rendered, and on Android it is a long-standing source of rows that go
        // permanently blank — the whole list can end up an empty white page
        // after a scroll or a tab switch. The batching props below deliver the
        // same scroll performance without that failure mode.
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
