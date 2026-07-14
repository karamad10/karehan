import { type ReactNode } from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";

// Full-color mark for light backgrounds; white+orange reversed mark for dark
// (the navy "T" would otherwise vanish on the dark navy surface).
const TS_MARK_LIGHT = require("../../assets/images/ts-mark.png");
const TS_MARK_DARK = require("../../assets/images/ts-mark-ondark.png");

/**
 * In-page screen header (TalentSouq): a persistent brand bar — the TS logo mark
 * on the leading side and screen actions (bell, etc.) trailing. The screen name
 * itself lives in the bottom tab bar, so no redundant title is shown here.
 * `title`/`eyebrow` are accepted for call-site compatibility (used for a11y).
 */
export function PageTitle({
  title,
  right,
}: {
  title: string;
  eyebrow?: string;
  right?: ReactNode;
}) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View
      accessibilityLabel={title}
      style={{
        flexDirection: i18n.isRTL ? "row-reverse" : "row",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: 40,
        borderBottomWidth: 1,
        borderBottomColor: t.color.line,
        paddingBottom: t.spacing.sm,
      }}
    >
      <Image source={t.mode === "dark" ? TS_MARK_DARK : TS_MARK_LIGHT} contentFit="contain" style={{ width: 34, height: 34 }} accessibilityIgnoresInvertColors />
      {right}
    </View>
  );
}
