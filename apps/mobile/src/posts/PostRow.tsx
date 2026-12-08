import { memo, useState } from "react";
import { Pressable, ScrollView, View, useWindowDimensions } from "react-native";
import { Image } from "expo-image";
import { Text } from "../ui/Text";
import { Avatar } from "../ui/Avatar";
import { Icon } from "../ui/Icon";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { formatTimeAgo } from "./timeAgo";
import type { UserPost } from "./types";
import { useAuth } from "../auth/useAuth";
import { SafetyMenu } from "../safety/SafetyMenu";

/** Past this, the body collapses behind a "Show more". ~6 lines at body size. */
const COLLAPSE_AT = 260;

/**
 * One post in the feed, edge to edge.
 *
 * Replaces PostCard, which wrapped every post in the same bordered white
 * container the news items and the composer also used — so the feed read as an
 * undifferentiated stack of boxes, each one nesting an image inside a card
 * inside a padded list. Here the post sits directly on the page: text is
 * inset to the screen gutter, images run the full width, and a single hairline
 * separates one post from the next.
 *
 * Callbacks take ids rather than closing over the post, so HomeFeed can pass
 * one stable handler for the whole list instead of allocating two closures per
 * row on every render.
 */
export const PostRow = memo(function PostRow({
  post,
  canMessage,
  onMessage,
  onPressAuthor,
}: {
  post: UserPost;
  canMessage?: boolean;
  onMessage?: (postId: string, authorName?: string | null) => void;
  onPressAuthor?: (authorId: string) => void;
}) {
  const t = useTheme();
  const { isRTL, language, t: tr } = useI18n();
  const { width } = useWindowDimensions();
  const [expanded, setExpanded] = useState(false);
  const { userId } = useAuth();
  const isMine = post.author_id === userId;

  const name = post.author_name || (post.author_role === "employer" ? "Employer" : "Job seeker");
  const roleLabel = post.author_role === "employer" ? "Employer" : post.author_role === "admin" ? "Admin" : "Job seeker";
  const row = isRTL ? "row-reverse" : "row";
  const gutter = t.screenPadding;
  const body = post.body ?? "";
  const collapsible = body.length > COLLAPSE_AT;

  return (
    <View
      style={{
        // Highlighted posts get a tint across the whole row rather than an
        // accent border, which is what a card had to use to show emphasis.
        backgroundColor: post.is_highlighted ? t.color.accentTint : t.color.paper,
        paddingTop: t.spacing.md,
        paddingBottom: t.spacing.ms,
        borderBottomWidth: 1,
        borderBottomColor: t.color.line,
      }}
    >
      <View style={{ paddingHorizontal: gutter, gap: t.spacing.sm }}>
        <View style={{ flexDirection: row, alignItems: "center", justifyContent: "space-between", gap: t.spacing.sm }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={name}
            disabled={!onPressAuthor}
            onPress={() => onPressAuthor?.(post.author_id)}
            style={({ pressed }) => ({
              flex: 1,
              minWidth: 0,
              flexDirection: row,
              alignItems: "center",
              gap: t.spacing.ms,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Avatar uri={post.author_avatar_url} monogram={(name[0] ?? "•").toUpperCase()} size="md" />
            <View style={{ flex: 1, minWidth: 0, gap: 2, alignItems: isRTL ? "flex-end" : "flex-start" }}>
              <Text
                raw
                numberOfLines={1}
                style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, lineHeight: t.font.line.title, color: t.color.ink }}
              >
                {name}
              </Text>
              {/* Role and age on one muted line. They were a coloured RoleBadge
                  chip plus a dot plus a full date — three objects for what is
                  secondary information on every single row. */}
              <Text
                raw
                numberOfLines={1}
                style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
              >
                {`${tr(roleLabel)} · ${formatTimeAgo(post.created_at, language)}`}
              </Text>
            </View>
          </Pressable>
          {post.is_highlighted ? (
            <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs }}>
              <Icon name="premium" size={t.icon.xs} color={t.color.accentDeep} />
              <Text
                style={{
                  color: t.color.accentDeep,
                  fontSize: t.font.size.micro,
                  lineHeight: t.font.line.micro,
                  fontFamily: t.font.family.uiBold,
                }}
              >
                Premium
              </Text>
            </View>
          ) : null}
          {/* Report the post or block its author (guideline 1.2). */}
          {!isMine ? (
            <SafetyMenu target={{ type: "post", id: post.id }} user={{ id: post.author_id, name: post.author_name }} />
          ) : null}
        </View>

        {body ? (
          <View style={{ gap: t.spacing.xs }}>
            <Text
              raw
              numberOfLines={collapsible && !expanded ? 6 : undefined}
              style={{ color: t.color.ink, fontSize: t.font.size.body, lineHeight: t.font.line.body }}
            >
              {body}
            </Text>
            {collapsible ? (
              <Text
                onPress={() => setExpanded((v) => !v)}
                style={{
                  color: t.color.primary,
                  fontSize: t.font.size.meta,
                  lineHeight: t.font.line.meta,
                  fontFamily: t.font.family.uiBold,
                  alignSelf: isRTL ? "flex-end" : "flex-start",
                }}
              >
                {expanded ? "Show less" : "Show more"}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>

      {post.images.length === 1 ? (
        <Image
          source={{ uri: post.images[0].url }}
          contentFit="cover"
          transition={180}
          // Keeps the decoded bitmap attached to this post as FlatList recycles
          // the row, so scrolling back up does not re-flash every image.
          recyclingKey={post.id}
          cachePolicy="memory-disk"
          accessibilityIgnoresInvertColors
          style={{
            marginTop: t.spacing.ms,
            width,
            height: post.image_layout === "large" ? width : 220,
            backgroundColor: t.color.surface2,
          }}
        />
      ) : post.images.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={264 + t.spacing.sm}
          snapToAlignment="start"
          style={{ marginTop: t.spacing.ms }}
          contentContainerStyle={{ paddingHorizontal: gutter, gap: t.spacing.sm }}
        >
          {post.images.map((img, i) => (
            <Image
              key={`${img.url}-${i}`}
              source={{ uri: img.url }}
              contentFit="cover"
              transition={180}
              recyclingKey={`${post.id}-${i}`}
              cachePolicy="memory-disk"
              accessibilityIgnoresInvertColors
              style={{ width: 264, height: 264, borderRadius: t.radius.lg, backgroundColor: t.color.surface2 }}
            />
          ))}
        </ScrollView>
      ) : null}

      {canMessage && onMessage ? (
        <View style={{ flexDirection: row, justifyContent: "flex-end", paddingHorizontal: gutter - t.spacing.ms, paddingTop: t.spacing.xs }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr("Message")}
            onPress={() => onMessage(post.id, name)}
            style={({ pressed }) => ({
              flexDirection: row,
              alignItems: "center",
              gap: t.spacing.xs,
              minHeight: 44,
              paddingHorizontal: t.spacing.ms,
              borderRadius: t.radius.sm,
              backgroundColor: pressed ? t.color.primaryTint : "transparent",
            })}
          >
            <Icon name="message" size={t.icon.sm} color={t.color.primary} />
            <Text
              style={{
                color: t.color.primary,
                fontSize: t.font.size.meta,
                lineHeight: t.font.line.meta,
                fontFamily: t.font.family.uiBold,
              }}
            >
              Message
            </Text>
          </Pressable>
        </View>
      ) : null}
    </View>
  );
});
