import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, RefreshControl, Switch, TextInput, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { SymbolView } from "expo-symbols";
import { Card, Chip, EmptyState, ErrorState, Icon, IconButton, SkeletonList, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { useSubscription } from "../billing/useSubscription";
import { useStartPostMessageThread } from "../messages/useMessages";
import { NotificationBellButton } from "../notifications/NotificationBellButton";
import { useCreatePost, usePosts } from "./usePosts";
import { useJobNews } from "./useJobNews";
import { PostCard } from "./PostCard";
import { NewsCard } from "./NewsCard";
import { HomeHero } from "../home/HomeHero";
import { ComposerPrompt } from "./ComposerPrompt";
import { useProfileIdentity } from "../profile/useProfileIdentity";
import { POST_MAX_CHARS, POST_MAX_IMAGES, type JobNewsItem, type UserPost } from "./types";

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

export function HomeFeed({ role: appRole }: { role: "seeker" | "employer" }) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { role, userId } = useAuth();
  const subscription = useSubscription();
  const posts = usePosts();
  const news = useJobNews();
  const createPost = useCreatePost();
  const postMessages = useStartPostMessageThread();
  const [body, setBody] = useState("");
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [imageLayout, setImageLayout] = useState<"cropped" | "large">("cropped");
  const [highlighted, setHighlighted] = useState(false);
  const [uploadInfo, setUploadInfo] = useState<{ done: number; total: number } | null>(null);
  // The composer used to be permanently mounted, so ~175pt of write-a-post
  // chrome sat above the feed on every visit — including for job seekers, who
  // open this screen to read, not to publish. It now starts as a one-line
  // prompt and expands on tap.
  const [composerOpen, setComposerOpen] = useState(false);
  const identity = useProfileIdentity();
  const canHighlight = role === "employer" && subscription.isPro;
  const showPremium = role === "employer";

  const flatPosts = useMemo(() => posts.data?.pages.flat() ?? [], [posts.data]);
  const feed = useMemo(() => mixFeed(flatPosts, news.data ?? []), [flatPosts, news.data]);

  const remaining = POST_MAX_IMAGES - imageUris.length;
  const pickImage = async () => {
    if (remaining <= 0) return;
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsMultipleSelection: true,
      selectionLimit: remaining,
    });
    if (!result.canceled) {
      setImageUris((prev) => [...prev, ...result.assets.map((a) => a.uri)].slice(0, POST_MAX_IMAGES));
    }
  };

  const moveImage = (from: number, to: number) => {
    if (to < 0 || to >= imageUris.length) return;
    setImageUris((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const publish = async () => {
    try {
      await createPost.mutateAsync({
        body,
        imageUris,
        imageLayout,
        highlighted: highlighted && canHighlight,
        onProgress: (done, total) => setUploadInfo({ done, total }),
      });
      // Success feedback; only clear the draft AFTER a confirmed publish so a
      // failure never discards typed content (audit #16b).
      setBody("");
      setImageUris([]);
      setComposerOpen(false);
      setImageLayout("cropped");
      setHighlighted(false);
      Alert.alert(i18n.t("Published"));
    } catch (error: any) {
      Alert.alert(i18n.t("Couldn't publish"), error?.message ?? i18n.t("Please try again."));
    } finally {
      setUploadInfo(null);
    }
  };

  const openPostMessages = async (postId: string) => {
    try {
      const threadId = await postMessages.start(postId);
      router.push({
        pathname: appRole === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread",
        params: { threadId },
      });
    } catch (error: any) {
      Alert.alert(i18n.t("Couldn't open messages"), error?.message ?? i18n.t("Please try again."));
    }
  };

  const header = (
    <View style={{ gap: t.spacing.md, marginBottom: t.spacing.md }}>
      <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: i18n.isRTL ? "flex-start" : "flex-end" }}>
        <NotificationBellButton to={appRole === "employer" ? "/(employer)/notifications" : "/(seeker)/notifications"} />
      </View>
      <HomeHero role={appRole} roleLabel={appRole === "employer" ? "Employer" : "Job seeker"} />
      {!composerOpen ? (
        <ComposerPrompt
          name={identity.name}
          avatarUrl={identity.avatarUrl}
          onPress={() => setComposerOpen(true)}
          onPickImage={() => {
            setComposerOpen(true);
            pickImage();
          }}
        />
      ) : (
      <Card style={{ gap: t.spacing.sm }}>
        <TextInput
          autoFocus
          accessibilityLabel={i18n.t("Write a post")}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={POST_MAX_CHARS}
          placeholder={i18n.t("Share hiring updates, career wins, or job-search advice.")}
          placeholderTextColor={t.color.muted}
          style={{
            minHeight: 62,
            maxHeight: 110,
            color: t.color.ink,
            fontFamily: t.font.family.ui,
            fontSize: t.font.size.body,
            textAlignVertical: "top",
            textAlign: i18n.isRTL ? "right" : "left",
          }}
        />
        {/* Live counter; warns in the last 10% and is hard-capped by maxLength. */}
        <Text
          raw
          style={{
            alignSelf: i18n.isRTL ? "flex-start" : "flex-end",
            fontSize: t.font.size.micro,
            color: body.length >= POST_MAX_CHARS * 0.9 ? t.color.danger : t.color.muted,
          }}
        >
          {body.length}/{POST_MAX_CHARS}
        </Text>
        {imageUris.length ? (
          <View style={{ gap: t.spacing.sm }}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
              {imageUris.map((uri, index) => (
                <View key={`${uri}-${index}`} style={{ width: 72, gap: 4 }}>
                  <View>
                    <Image source={{ uri }} style={{ width: 72, height: 72, borderRadius: t.radius.sm, backgroundColor: t.color.line }} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={i18n.t("Remove image")}
                      onPress={() => setImageUris((prev) => prev.filter((_, i) => i !== index))}
                      hitSlop={6}
                      style={{ position: "absolute", top: -6, right: -6, width: 22, height: 22, borderRadius: 11, backgroundColor: t.color.danger, alignItems: "center", justifyContent: "center" }}
                    >
                      <Icon name="close" size={14} color={t.color.onDanger} />
                    </Pressable>
                  </View>
                  {imageUris.length > 1 ? (
                    <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                      <IconButton
                        icon="chevronLeft"
                        label="Move left"
                        tone="primary"
                        disabled={index === 0}
                        onPress={() => moveImage(index, index - 1)}
                      />
                      <IconButton
                        icon="chevronRight"
                        label="Move right"
                        tone="primary"
                        disabled={index === imageUris.length - 1}
                        onPress={() => moveImage(index, index + 1)}
                      />
                    </View>
                  ) : null}
                </View>
              ))}
            </View>
            {uploadInfo ? (
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
                {i18n.t("Uploading…")} {uploadInfo.done}/{uploadInfo.total}
              </Text>
            ) : null}
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.xs }}>
              {(["cropped", "large"] as const).map((layout) => (
                <Chip
                  key={layout}
                  label={i18n.t(layout === "cropped" ? "Cropped" : "Large")}
                  selected={imageLayout === layout}
                  onPress={() => setImageLayout(layout)}
                />
              ))}
            </View>
          </View>
        ) : null}
        {showPremium ? (
          <View style={{ gap: t.spacing.xs }}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.md }}>
              <Text style={{ flex: 1 }}>Premium highlight</Text>
              <Switch
                value={highlighted && canHighlight}
                disabled={!canHighlight}
                onValueChange={setHighlighted}
                trackColor={{ true: t.color.accent, false: t.color.line }}
                thumbColor="#fff"
              />
            </View>
            {!canHighlight ? (
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
                Highlights are available on eligible organization plans.
              </Text>
            ) : null}
          </View>
        ) : null}
        <View
          style={{
            borderTopColor: t.color.line,
            borderTopWidth: 1,
            marginHorizontal: -t.spacing.md,
            paddingHorizontal: t.spacing.md,
            paddingTop: t.spacing.sm,
            flexDirection: i18n.isRTL ? "row-reverse" : "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: t.spacing.sm,
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t("Add image")}
            onPress={pickImage}
            style={{
              width: 40,
              height: 40,
              borderRadius: t.radius.pill,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.color.primaryTint,
            }}
          >
            <SymbolView
              name={{ ios: "photo", android: "image", web: "image" }}
              tintColor={t.color.primaryDeep}
              size={20}
              style={{ width: 20, height: 20 }}
            />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={!body.trim() || createPost.isPending}
            onPress={publish}
            style={{
              minWidth: 96,
              minHeight: 40,
              borderRadius: t.radius.pill,
              backgroundColor: !body.trim() ? t.color.line : t.color.primary,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: t.spacing.md,
            }}
          >
            {createPost.isPending ? (
              <ActivityIndicator color={t.color.onPrimary} />
            ) : (
              <Text
                raw
                style={{
                  color: !body.trim() ? t.color.muted : t.color.onPrimary,
                  fontFamily: t.font.family.uiBold,
                  fontSize: t.font.size.meta,
                }}
              >
                {i18n.t("Post")}
              </Text>
            )}
          </Pressable>
        </View>
      </Card>
      )}
    </View>
  );

  const empty = posts.isLoading ? (
    <SkeletonList count={3} />
  ) : posts.isError ? (
    <ErrorState onRetry={() => { posts.refetch(); news.refetch(); }} />
  ) : (
    <EmptyState icon="news" title="No posts yet" body="Be the first to share a hiring update or career win." />
  );

  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <Animated.FlatList
        itemLayoutAnimation={LinearTransition.springify().mass(0.5).damping(18).stiffness(160)}
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md }}
        data={feed}
        keyExtractor={(item) => (item.kind === "post" ? `post-${item.post.id}` : `news-${item.news.id}`)}
        ListHeaderComponent={header}
        ListEmptyComponent={empty}
        ListFooterComponent={
          posts.isFetchingNextPage
            ? <ActivityIndicator color={t.color.primary} style={{ paddingVertical: t.spacing.md }} />
            : null
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        removeClippedSubviews
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (posts.hasNextPage && !posts.isFetchingNextPage) posts.fetchNextPage();
        }}
        refreshControl={
          <RefreshControl
            tintColor={t.color.primary}
            refreshing={posts.isRefetching || news.isRefetching}
            onRefresh={() => { posts.refetch(); news.refetch(); }}
          />
        }
        renderItem={({ item }) =>
          item.kind === "post" ? (
            <PostCard
              post={item.post}
              canMessage={item.post.author_id !== userId}
              onMessage={() => openPostMessages(item.post.id)}
              onPressAuthor={() => router.push({ pathname: appRole === "employer" ? "/(employer)/user" : "/(seeker)/user", params: { id: item.post.author_id } })}
            />
          ) : (
            <NewsCard item={item.news} />
          )
        }
      />
    </SafeAreaView>
  );
}
