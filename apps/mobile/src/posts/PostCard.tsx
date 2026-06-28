import { Pressable, View } from "react-native";
import { Image } from "expo-image";
import { Text } from "../ui/Text";
import { Avatar } from "../ui/Avatar";
import { Card } from "../ui/Card";
import { RoleBadge } from "../ui/RoleBadge";
import { Button } from "../ui/Button";
import { Icon } from "../ui/Icon";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { UserPost } from "./types";

export function PostCard({ post, canMessage, onMessage, onPressAuthor }: { post: UserPost; canMessage?: boolean; onMessage?: () => void; onPressAuthor?: () => void }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  const name = post.author_name || (post.author_role === "employer" ? "Employer" : "Job seeker");
  const role = post.author_role === "employer" ? "employer" : post.author_role === "admin" ? "admin" : "seeker";

  return (
    <Card padded={false} highlighted={post.is_highlighted}>
      <View style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name}
            disabled={!onPressAuthor}
            onPress={onPressAuthor}
            style={{ flex: 1, minWidth: 0, flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10 }}
          >
            <Avatar uri={post.author_avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size={40} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text raw style={{ fontFamily: t.font.family.uiBold }}>{name}</Text>
              <RoleBadge role={role} />
            </View>
          </Pressable>
          {post.is_highlighted ? (
            <View
              style={{
                flexDirection: isRTL ? "row-reverse" : "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: t.color.accentTint,
                borderRadius: t.radius.pill,
                paddingVertical: 3,
                paddingHorizontal: 9,
              }}
            >
              <Icon name="premium" size={11} color={t.color.accent} />
              <Text style={{ color: t.color.accent, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
                Premium
              </Text>
            </View>
          ) : null}
        </View>
        <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: 22 }}>{post.body}</Text>
      </View>
      {post.image_url ? (
        <Image
          source={{ uri: post.image_url }}
          contentFit="cover"
          transition={250}
          accessibilityIgnoresInvertColors
          style={{
            marginHorizontal: t.spacing.md,
            borderRadius: t.radius.md,
            width: undefined,
            height: post.image_layout === "large" ? undefined : 200,
            aspectRatio: post.image_layout === "large" ? 1 : undefined,
            backgroundColor: t.color.line,
          }}
        />
      ) : null}
      <View
        style={{
          paddingHorizontal: t.spacing.md,
          paddingVertical: t.spacing.sm + 2,
          flexDirection: isRTL ? "row-reverse" : "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: t.spacing.sm,
        }}
      >
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {new Date(post.created_at).toLocaleDateString()}
        </Text>
        {canMessage && onMessage ? (
          <Button label="Message" icon="message" onPress={onMessage} variant="secondary" size="sm" />
        ) : null}
      </View>
    </Card>
  );
}
