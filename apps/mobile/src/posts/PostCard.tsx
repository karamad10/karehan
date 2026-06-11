import { Image, Pressable, View } from "react-native";
import { Text } from "../ui/Text";
import { Avatar } from "../ui/Avatar";
import { useTheme } from "../theme/useTheme";
import type { UserPost } from "./types";

export function PostCard({ post, canMessage, onMessage }: { post: UserPost; canMessage?: boolean; onMessage?: () => void }) {
  const t = useTheme();
  const name = post.author_name || (post.author_role === "employer" ? "Employer" : "Job seeker");

  return (
    <View
      style={{
        backgroundColor: t.color.surface,
        borderColor: post.is_highlighted ? t.color.ochre : t.color.line,
        borderWidth: post.is_highlighted ? 2 : 1,
        borderRadius: t.radius.md,
        overflow: "hidden",
      }}
    >
      {post.image_url ? (
        <Image
          source={{ uri: post.image_url }}
          resizeMode="cover"
          style={{
            width: "100%",
            height: post.image_layout === "large" ? undefined : 180,
            aspectRatio: post.image_layout === "large" ? 1 : undefined,
            backgroundColor: t.color.line,
          }}
        />
      ) : null}
      <View style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Avatar uri={post.author_avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size={38} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text raw style={{ fontFamily: t.font.family.uiBold }}>{name}</Text>
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
                {post.author_role === "employer" ? "Employer" : post.author_role === "admin" ? "Admin" : "Job seeker"}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: "flex-end", gap: 6 }}>
            {post.is_highlighted ? (
              <Text raw style={{ color: t.color.ochre, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                Premium
              </Text>
            ) : null}
            {canMessage ? (
              <Pressable accessibilityRole="button" onPress={onMessage} hitSlop={8}>
                <Text style={{ color: t.color.emerald, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
                  Message
                </Text>
              </Pressable>
            ) : null}
          </View>
        </View>
        <Text raw style={{ color: t.color.ink, lineHeight: 21 }}>{post.body}</Text>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {new Date(post.created_at).toLocaleDateString()}
        </Text>
      </View>
    </View>
  );
}
