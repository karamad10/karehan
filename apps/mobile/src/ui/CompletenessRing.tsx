import { View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

export function CompletenessRing({
  percent,
  size = 46,
  color = "#F4D58A",
}: {
  percent: number;
  size?: number;
  color?: string;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const r = (size - 8) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <View
      accessibilityLabel={i18n.t("Profile {percent}% complete", { percent: clamped })}
      style={{ width: size, alignItems: "center" }}
    >
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.28)"
          strokeWidth={4}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - clamped / 100)}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text
        style={{
          position: "absolute",
          top: size / 2 - 10,
          color: "#fff",
          fontSize: 13,
          fontFamily: t.font.family.uiBold,
        }}
      >
        {clamped}
      </Text>
    </View>
  );
}
