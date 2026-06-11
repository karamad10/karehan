import { Image, View } from "react-native";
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
  if (uri)
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: 20 }}
      />
    );
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: 20,
        backgroundColor: t.color.tint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        style={{
          fontFamily: t.font.family.display,
          fontSize: size * 0.4,
          color: t.color.emeraldDeep,
        }}
      >
        {monogram}
      </Text>
    </View>
  );
}
