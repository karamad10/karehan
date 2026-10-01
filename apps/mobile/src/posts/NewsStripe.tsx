import { memo } from "react";
import { Linking, Pressable, View } from "react-native";
import { Text } from "../ui/Text";
import { Icon } from "../ui/Icon";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { formatTimeAgo } from "./timeAgo";
import type { JobNewsItem } from "./types";

/**
 * A jobs-news item, interleaved between posts.
 *
 * It used to be a Card — the same shell as a post, at the same weight, so the
 * two content types were indistinguishable at a glance and the feed had no
 * texture. This is a filled band with a brand rail at the screen edge: clearly
 * an interruption, clearly not something a person wrote, and about half the
 * height it was.
 */
export const NewsStripe = memo(function NewsStripe({ item }: { item: JobNewsItem }) {
  const t = useTheme();
  const { isRTL, language, t: tr } = useI18n();
  const row = isRTL ? "row-reverse" : "row";
  const meta = [item.source, item.publishedAt ? formatTimeAgo(item.publishedAt, language) : null].filter(Boolean).join(" · ");

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${tr("Jobs news")}: ${item.title}`}
      onPress={() => Linking.openURL(item.url)}
      style={({ pressed }) => ({
        backgroundColor: pressed ? t.color.primaryTint : t.color.surface2,
        borderBottomWidth: 1,
        borderBottomColor: t.color.line,
      })}
    >
      {/* The rail sits at the physical screen edge, outside the text gutter, so
          the stripe reads as a full-bleed band rather than an inset card. */}
      <View
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: isRTL ? undefined : 0,
          right: isRTL ? 0 : undefined,
          width: 3,
          backgroundColor: t.color.primary,
        }}
      />
      <View
        style={{
          flexDirection: row,
          alignItems: "center",
          gap: t.spacing.ms,
          paddingVertical: t.spacing.ms,
          paddingHorizontal: t.screenPadding,
        }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: t.spacing.xs }}>
          <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.xs }}>
            <Icon name="news" size={t.icon.xs} color={t.color.primary} />
            <Text
              style={{
                color: t.color.primary,
                fontSize: t.font.size.micro,
                lineHeight: t.font.line.micro,
                fontFamily: t.font.family.uiBold,
              }}
            >
              Jobs news
            </Text>
          </View>
          <Text
            raw
            numberOfLines={2}
            style={{
              color: t.color.ink,
              fontSize: t.font.size.title,
              lineHeight: t.font.line.title,
              fontFamily: t.font.family.uiBold,
            }}
          >
            {item.title}
          </Text>
          {meta ? (
            <Text raw numberOfLines={1} style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
              {meta}
            </Text>
          ) : null}
        </View>
        <Icon name={isRTL ? "chevronLeft" : "chevronRight"} size={t.icon.xs} color={t.color.muted} />
      </View>
    </Pressable>
  );
});
