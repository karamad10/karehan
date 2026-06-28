import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, FlatList, Image, Pressable, RefreshControl, Switch, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { SymbolView } from "expo-symbols";
import { Card, Chip, EmptyState, ErrorState, PageTitle, SkeletonList, Text } from "../ui";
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
import { SeekerHomeBlocks } from "../home/SeekerHomeBlocks";
import type { JobNewsItem, UserPost } from "./types";

type FeedItem =
  | { kind: "post"; post: UserPost }
  | { kind: "news"; news: JobNewsItem };

function mixFeed(posts: UserPost[], news: JobNewsItem[]): FeedItem[] {
  const items: FeedItem[] = [];
  let newsIndex = 0;

  posts.forEach((post, index) => {
    if (index === 1 && news[newsIndex]) {
      items.push({ kind: "news", news: news[newsIndex++] });
    }
    items.push({ kind: "post", post });
    if ((index + 1) % 3 === 0 && news[newsIndex]) {
      items.push({ kind: "news", news: news[newsIndex++] });
    }
  });

  if (!posts.length) {
    news.slice(0, 6).forEach((item) => items.push({ kind: "news", news: item }));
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
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [imageLayout, setImageLayout] = useState<"cropped" | "large">("cropped");
  const [highlighted, setHighlighted] = useState(false);
  const canHighlight = role === "employer" && subscription.isPro;
  const showPremium = role === "employer";

  const flatPosts = useMemo(() => posts.data?.pages.flat() ?? [], [posts.data]);
  const feed = useMemo(() => mixFeed(flatPosts, news.data ?? []), [flatPosts, news.data]);

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (!result.canceled) setImageUri(result.assets[0].uri);
  };

  const publish = async () => {
    try {
      await createPost.mutateAsync({ body, imageUri, imageLayout, highlighted: highlighted && canHighlight });
      setBody("");
      setImageUri(null);
      setImageLayout("cropped");
      setHighlighted(false);
    } catch (error: any) {
      Alert.alert(i18n.t("Couldn't publish"), error?.message ?? i18n.t("Please try again."));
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
      <PageTitle
        title="Home"
        right={<NotificationBellButton to={appRole === "employer" ? "/(employer)/notifications" : "/(seeker)/notifications"} />}
      />
      <Card style={{ gap: t.spacing.sm }}>
        <TextInput
          accessibilityLabel={i18n.t("Write a post")}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={2000}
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
            writingDirection: i18n.isRTL ? "rtl" : "ltr",
          }}
        />
        {imageUri ? (
          <View style={{ gap: t.spacing.sm }}>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.sm }}>
              <Image
                source={{ uri: imageUri }}
                style={{ width: 44, height: 44, borderRadius: t.radius.sm, backgroundColor: t.color.line }}
              />
              <Pressable accessibilityRole="button" onPress={() => setImageUri(null)}>
                <Text style={{ color: t.color.danger, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                  Remove image
                </Text>
              </Pressable>
            </View>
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
              <Text
                onPress={() => router.push("/(employer)/billing")}
                style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
              >
                Upgrade to Pro to highlight posts.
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
      {appRole === "seeker" ? <SeekerHomeBlocks /> : null}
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
      <FlatList
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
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
