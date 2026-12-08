import { View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";

/** Named sizes only — no free numbers. `md` is the list default and the tap-target constant. */
export const avatarSize = { xs: 32, sm: 40, md: 44, lg: 64, xl: 96 } as const;
export type AvatarSize = keyof typeof avatarSize;

/**
 * Avatar.
 *
 * Two fixes beyond the repaint: the well used `successTint` with `successDeep`
 * initials, so every person in the app sat in a green box that read as a
 * "positive" status; and the corner was `size * 0.32`, which gave every one of
 * the six sizes in use a different radius. Now neutral, with two radii off the
 * scale.
 */
export function Avatar({
  uri,
  monogram,
  size = "md",
  logo = false,
  solid = false,
}: {
  uri?: string | null;
  monogram: string;
  size?: AvatarSize | number;
  /** A company logo: shown whole on a white tile instead of cropped to fill. */
  logo?: boolean;
  /** Monogram on the solid brand colour (the profile header), not the soft tint. */
  solid?: boolean;
}) {
  const t = useTheme();
  const px = typeof size === "number" ? size : avatarSize[size];
  const radius = px >= avatarSize.lg ? t.radius.lg : t.radius.md;
  if (uri && logo) {
    return (
      <View
        style={{
          width: px,
          height: px,
          borderRadius: radius,
          backgroundColor: "#FFFFFF",
          borderWidth: 1,
          borderColor: t.color.line,
          padding: Math.round(px * 0.1),
          overflow: "hidden",
        }}
      >
        <Image source={{ uri }} contentFit="contain" transition={150} style={{ flex: 1 }} />
      </View>
    );
  }
  if (uri) {
    return (
      <Image
        source={{ uri }}
        contentFit="cover"
        transition={150}
        style={{ width: px, height: px, borderRadius: radius, backgroundColor: t.color.surface2 }}
      />
    );
  }
  return (
    <View
      style={{
        width: px,
        height: px,
        borderRadius: radius,
        // The brand tint, not grey: a monogram tile should look like an identity, not a missing image.
        backgroundColor: solid ? t.color.primary : t.color.primaryTint,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        raw
        style={{
          fontFamily: t.font.family.uiBold,
          fontSize: Math.round(px * 0.38),
          lineHeight: Math.round(px * 0.46),
          color: solid ? t.color.onPrimary : t.color.onPrimaryTint,
        }}
      >
        {monogram}
      </Text>
    </View>
  );
}
