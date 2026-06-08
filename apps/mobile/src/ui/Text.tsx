import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/useTheme";

export function Text({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <RNText style={[{ color: t.color.ink, fontSize: t.font.md, fontFamily: t.font.family.ui }, style]} {...rest} />;
}

export function Display({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <RNText style={[{ color: t.color.ink, fontSize: t.font.xl, fontFamily: t.font.family.display }, style]} {...rest} />;
}
