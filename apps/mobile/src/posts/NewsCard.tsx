import { Linking, Pressable, View } from "react-native";
import { Text } from "../ui/Text";
import { useTheme } from "../theme/useTheme";
import type { JobNewsItem } from "./types";

export function NewsCard({ item }: { item: JobNewsItem }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => Linking.openURL(item.url)}
      style={{
        backgroundColor: t.color.indigoTint,
        borderColor: t.color.line,
        borderWidth: 1,
        borderRadius: t.radius.md,
        padding: t.spacing.md,
        gap: t.spacing.xs,
      }}
    >
      <View style={{ flexDirection: "row", justifyContent: "space-between", gap: t.spacing.md }}>
        <Text raw style={{ color: t.color.indigo, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
          JOBS NEWS
        </Text>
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
    </Pressable>
  );
}
