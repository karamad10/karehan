import { Image, View } from "react-native";
import { Text } from "../ui/Text";
import { useTheme } from "../theme/useTheme";
import type { UserPost } from "./types";

export function PostCard({ post }: { post: UserPost }) {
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
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: t.spacing.sm }}>
          <Text raw style={{ flex: 1, fontFamily: t.font.family.uiBold }}>{name}</Text>
          {post.is_highlighted ? (
            <Text raw style={{ color: t.color.ochre, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
              Premium
            </Text>
          ) : null}
        </View>
        <Text raw style={{ color: t.color.ink, lineHeight: 21 }}>{post.body}</Text>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {new Date(post.created_at).toLocaleDateString()}
        </Text>
      </View>
    </View>
  );
}
