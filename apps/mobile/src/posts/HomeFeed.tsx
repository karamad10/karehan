import { useMemo, useState } from "react";
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, Switch, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { SymbolView } from "expo-symbols";
import { Display, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useAuth } from "../auth/useAuth";
import { useSubscription } from "../billing/useSubscription";
import { useStartPostMessageThread } from "../messages/useMessages";
import { useCreatePost, usePosts } from "./usePosts";
import { useJobNews } from "./useJobNews";
import { PostCard } from "./PostCard";
import { NewsCard } from "./NewsCard";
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

export function HomeFeed({ accent }: { accent: "seeker" | "employer" }) {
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

  const feed = useMemo(() => mixFeed(posts.data ?? [], news.data ?? []), [posts.data, news.data]);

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
        pathname: accent === "employer" ? "/(employer)/message-thread" : "/(seeker)/message-thread",
        params: { threadId },
      });
    } catch (error: any) {
      Alert.alert(i18n.t("Couldn't open messages"), error?.message ?? i18n.t("Please try again."));
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
    >
      <Display style={{ fontSize: t.font.size.display }}>Home</Display>
      <View
        style={{
          backgroundColor: t.color.surface,
          borderColor: t.color.line,
          borderWidth: 1,
          borderRadius: t.radius.md,
          padding: t.spacing.sm,
          gap: t.spacing.sm,
        }}
      >
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
          Write a post
        </Text>
        <TextInput
          accessibilityLabel={i18n.t("Write a post")}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={2000}
          placeholder={i18n.t("Share hiring updates, career wins, or job-search advice.")}
          placeholderTextColor={t.color.muted}
          style={{
            borderColor: t.color.border,
            borderWidth: 1,
            borderRadius: t.radius.md,
            minHeight: 62,
            maxHeight: 110,
            paddingHorizontal: 12,
            paddingVertical: 10,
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
            <View style={{ flexDirection: "row", alignItems: "center", gap: t.spacing.sm }}>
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
            <View
              style={{
                flexDirection: "row",
                alignSelf: "flex-start",
                borderColor: t.color.border,
                borderWidth: 1,
                borderRadius: t.radius.pill,
                overflow: "hidden",
              }}
            >
              {(["cropped", "large"] as const).map((layout) => {
                const active = imageLayout === layout;
                return (
                  <Pressable
                    key={layout}
                    accessibilityRole="button"
                    onPress={() => setImageLayout(layout)}
                    style={{
                      backgroundColor: active ? t.color[accent] : t.color.surface,
                      paddingHorizontal: t.spacing.md,
                      paddingVertical: 7,
                    }}
                  >
                    <Text
                      style={{
                        color: active ? "#fff" : t.color.muted,
                        fontSize: t.font.size.meta,
                        fontFamily: t.font.family.uiBold,
                      }}
                    >
                      {layout === "cropped" ? "Cropped" : "Large"}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
        {showPremium ? (
          <View style={{ gap: t.spacing.xs }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.md }}>
              <Text style={{ flex: 1 }}>Premium highlight</Text>
              <Switch
                value={highlighted && canHighlight}
                disabled={!canHighlight}
                onValueChange={setHighlighted}
                trackColor={{ true: t.color.ochre, false: t.color.border }}
                thumbColor="#fff"
              />
            </View>
            {!canHighlight ? (
              <Text
                onPress={() => router.push("/(employer)/billing")}
                style={{ color: t.color.employer, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}
              >
                Upgrade to Pro to highlight posts.
              </Text>
            ) : null}
          </View>
        ) : null}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: t.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={i18n.t("Add image")}
            onPress={pickImage}
            style={{
              width: 42,
              height: 42,
              borderRadius: t.radius.pill,
              borderColor: t.color.border,
              borderWidth: 1,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: t.color.paper,
            }}
          >
            <SymbolView
              name={{ ios: "photo", android: "image", web: "image" }}
              tintColor={t.color[accent]}
              size={22}
              style={{ width: 22, height: 22 }}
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
              backgroundColor: !body.trim() ? t.color.border : t.color[accent],
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: t.spacing.md,
            }}
          >
            {createPost.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text raw style={{ color: "#fff", fontFamily: t.font.family.uiBold, fontSize: t.font.size.meta }}>
                {i18n.t("Post")}
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      {posts.isLoading ? <Text>Loading…</Text> : null}
      {feed.map((item) => (
        item.kind === "post"
          ? (
            <PostCard
              key={`post-${item.post.id}`}
              post={item.post}
              canMessage={item.post.author_id !== userId}
              onMessage={() => openPostMessages(item.post.id)}
            />
          )
          : <NewsCard key={`news-${item.news.id}`} item={item.news} />
      ))}
      {!posts.isLoading && !feed.length ? (
        <Text style={{ color: t.color.muted }}>No posts yet.</Text>
      ) : null}
    </ScrollView>
  );
}
