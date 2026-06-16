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
        <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 5 }}>
          <Icon name="news" size={12} color={t.color.primary} />
          <Text
            raw
            style={{
              color: t.color.primary,
              fontSize: t.font.size.micro,
              fontFamily: t.font.family.uiBold,
              letterSpacing: 1,
            }}
          >
            JOBS NEWS
          </Text>
        </View>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>
          {item.source}
        </Text>
      </View>
      <Text raw style={{ fontSize: t.font.size.title, fontFamily: t.font.family.uiBold, lineHeight: 22 }}>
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
