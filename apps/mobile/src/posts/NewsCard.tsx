import { Linking, View } from "react-native";
import { Text } from "../ui/Text";
import { Card } from "../ui/Card";
import { Icon } from "../ui/Icon";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { JobNewsItem } from "./types";

export function NewsCard({ item }: { item: JobNewsItem }) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <Card onPress={() => Linking.openURL(item.url)} style={{ gap: t.spacing.xs }}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", justifyContent: "space-between", gap: t.spacing.md }}>
        {/* Was a hardcoded ALL-CAPS "JOBS NEWS" with 1px tracking — the same
            shouting eyebrow removed everywhere else. It survived the earlier
            sweep because the string is a literal, not a .toUpperCase() call. */}
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.xs }}>
          <Icon name="news" size={16} color={t.color.primary} />
          <Text
            style={{
              color: t.color.primary,
              fontSize: t.font.size.meta,
              lineHeight: t.font.line.meta,
              fontFamily: t.font.family.uiBold,
            }}
          >
            Jobs news
          </Text>
        </View>
        <Text
          raw
          numberOfLines={1}
          style={{ flexShrink: 1, color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}
        >
          {item.source}
        </Text>
      </View>
      <Text
        raw
        numberOfLines={3}
        style={{
          fontSize: t.font.size.title,
          lineHeight: t.font.line.title,
          fontFamily: t.font.family.uiBold,
          color: t.color.ink,
        }}
      >
        {item.title}
      </Text>
      {item.publishedAt ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {new Date(item.publishedAt).toLocaleDateString()}
        </Text>
      ) : null}
    </Card>
  );
}
