import { Text as RNText, type TextProps } from "react-native";
import { useTheme } from "../theme/useTheme";

export function Text({ style, ...rest }: TextProps) {
  const t = useTheme();
  return <RNText style={[{ color: t.color.text, fontSize: t.font.md }, style]} {...rest} />;
}
