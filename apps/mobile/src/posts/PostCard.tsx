import { Pressable, ScrollView, View } from "react-native";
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
  const date = new Date(post.created_at).toLocaleDateString();

  return (
    <Card padded={false} highlighted={post.is_highlighted}>
      <View style={{ padding: t.spacing.md, gap: t.spacing.sm }}>
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "flex-start", justifyContent: "space-between", gap: t.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name}
            disabled={!onPressAuthor}
            onPress={onPressAuthor}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              flexDirection: isRTL ? "row-reverse" : "row",
              alignItems: "center",
              gap: 11,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Avatar uri={post.author_avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size={44} />
            <View style={{ flex: 1, minWidth: 0, gap: 4, alignItems: isRTL ? "flex-end" : "flex-start" }}>
              <Text raw numberOfLines={1} style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, color: t.color.ink }}>
                {name}
              </Text>
              <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 6 }}>
                <RoleBadge role={role} />
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>·</Text>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{date}</Text>
              </View>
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
                paddingVertical: 4,
                paddingHorizontal: 10,
              }}
            >
              <Icon name="premium" size={14} color={t.color.accentDeep} />
              <Text style={{ color: t.color.accentDeep, fontSize: t.font.size.micro, lineHeight: t.font.line.micro, fontFamily: t.font.family.uiBold }}>
                Premium
              </Text>
            </View>
          ) : null}
        </View>
        {post.body ? (
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: 22 }}>{post.body}</Text>
        ) : null}
      </View>
      {post.images.length === 1 ? (
        <Image
          source={{ uri: post.images[0].url }}
          contentFit="cover"
          transition={250}
          accessibilityIgnoresInvertColors
          style={{
            marginHorizontal: t.spacing.md,
            borderRadius: t.radius.lg,
            width: undefined,
            height: post.image_layout === "large" ? undefined : 200,
            aspectRatio: post.image_layout === "large" ? 1 : undefined,
            backgroundColor: t.color.line,
          }}
        />
      ) : post.images.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ paddingHorizontal: t.spacing.md, gap: t.spacing.sm }}
        >
          {post.images.map((img, i) => (
            <Image
              key={`${img.url}-${i}`}
              source={{ uri: img.url }}
              contentFit="cover"
              transition={250}
              accessibilityIgnoresInvertColors
              style={{ width: 240, height: 240, borderRadius: t.radius.lg, backgroundColor: t.color.line }}
            />
          ))}
        </ScrollView>
      ) : null}
      {canMessage && onMessage ? (
        <View
          style={{
            paddingHorizontal: t.spacing.md,
            paddingTop: t.spacing.sm + 2,
            paddingBottom: t.spacing.md,
            flexDirection: isRTL ? "row-reverse" : "row",
            justifyContent: "flex-end",
          }}
        >
          <Button label="Message" icon="message" onPress={onMessage} variant="secondary" size="sm" />
        </View>
      ) : (
        <View style={{ height: t.spacing.xs }} />
      )}
    </Card>
  );
}
