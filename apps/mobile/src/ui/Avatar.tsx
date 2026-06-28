import { View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
export function Avatar({
  uri,
  monogram,
  size = 62,
}: {
  uri?: string | null;
  monogram: string;
  size?: number;
}) {
  const t = useTheme();
  // Sage avatars are squircles (rounded-rect), never circles.
  const squircle = Math.round(size * 0.32);
  if (uri)
    return (
      <Image
        source={{ uri }}
        contentFit="cover"
        transition={150}
        style={{ width: size, height: size, borderRadius: squircle, backgroundColor: t.color.successTint }}
      />
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: squircle,
        backgroundColor: t.color.successTint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        raw
        style={{
          fontFamily: t.font.family.display,
          fontSize: size * 0.4,
          color: t.color.successDeep,
        }}
      >
        {monogram}
      </Text>
    </View>
  );
}
