import { useState } from "react";
import { RefreshControl, ScrollView, TextInput, View } from "react-native";
import { Image } from "expo-image";
import { Card, Button, EmptyState, ErrorState, KeyboardFormScrollView, PageTitle, SkeletonList, Text, RowActions } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { formatDate } from "../lib/formatDate";
import { POST_MAX_CHARS } from "./types";
import { useDeletePost, useMyPosts, useUpdatePost } from "./usePosts";

// "My Posts" (audit #16c). Posts publish immediately (no moderation), so each is
// shown as Published, with delete (confirmed) and inline body editing.
export function MyPosts() {
  const t = useTheme();
  const i18n = useI18n();
  const { data, isLoading, isError, refetch, isRefetching } = useMyPosts();
  const del = useDeletePost();
  const update = useUpdatePost();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const save = async (id: string) => {
    await update.mutateAsync({ id, body: draft });
    setEditingId(null);
  };

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <PageTitle title="My Posts" eyebrow="Profile" />
      {isLoading ? <SkeletonList count={3} /> : null}
      {!isLoading && isError ? <ErrorState onRetry={refetch} /> : null}
      {!isLoading && !isError && (data ?? []).length === 0 ? (
        <EmptyState icon="news" title="No posts yet" body="Posts you share show up here." />
      ) : null}
      {(data ?? []).map((post) => (
        <Card key={post.id} style={{ gap: t.spacing.sm }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <View style={{ backgroundColor: t.color.successTint, borderRadius: t.radius.xs, paddingVertical: 4, paddingHorizontal: t.spacing.sm }}>
              <Text style={{ color: t.color.successDeep, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>Published</Text>
            </View>
            <RowActions
              onEdit={() => { setEditingId(post.id); setDraft(post.body); }}
              onDelete={() => del.mutate(post.id)}
            />
          </View>
          {editingId === post.id ? (
            <View style={{ gap: t.spacing.sm }}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                multiline
                maxLength={POST_MAX_CHARS}
                style={{
                  minHeight: 80,
                  borderWidth: 1.5,
                  borderColor: t.color.line,
                  borderRadius: t.radius.md,
                  padding: t.spacing.sm,
                  color: t.color.ink,
                  textAlignVertical: "top",
                }}
              />
              <View style={{ flexDirection: "row", gap: t.spacing.sm }}>
                <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" size="sm" onPress={() => setEditingId(null)} /></View>
                <View style={{ flex: 1 }}><Button label="Save" size="sm" loading={update.isPending} onPress={() => save(post.id)} /></View>
              </View>
            </View>
          ) : (
            <Text raw style={{ color: t.color.ink }}>{post.body}</Text>
          )}
          {post.images.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing.xs }}>
              {post.images.map((img, i) => (
                <Image key={`${img.url}-${i}`} source={{ uri: img.url }} style={{ width: 64, height: 64, borderRadius: t.radius.sm, backgroundColor: t.color.line }} />
              ))}
            </ScrollView>
          ) : null}
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{formatDate(post.created_at, i18n.language)}</Text>
        </Card>
      ))}
    </KeyboardFormScrollView>
  );
}
