import { useContext } from "react";
import { Pressable, Text as RNText, View } from "react-native";
import { SectionCard, SegmentedControl, Text } from "../ui";
import { useTheme } from "./useTheme";
import { ThemePreferenceContext } from "./ThemeProvider";
import { refreshFamilies, refreshPalettes, type DesignName, type RefreshFont } from "./tokens";

const DESIGNS = [
  { value: "classic", label: "Classic" },
  { value: "refresh", label: "Refresh" },
] as const;

const FONTS: { value: RefreshFont; name: string }[] = [
  { value: "bricolage", name: "Bricolage Grotesque + Instrument Sans" },
  { value: "schibsted", name: "Schibsted Grotesk" },
  { value: "instrument", name: "Instrument Sans" },
];

/**
 * Design experiment controls (development builds only): switch the whole app
 * between the current look and "Refresh", and pick Refresh's font pair from
 * live samples of TalentSouq's own text rather than from a list of names.
 * Release builds never render this and always get Classic.
 */
export function DesignLab() {
  const t = useTheme();
  const { design, setDesign, refreshFont, setRefreshFont } = useContext(ThemePreferenceContext);
  if (!__DEV__) return null;
  // Samples are always drawn in Refresh's own colours so they read the same in either look.
  const ink = refreshPalettes[t.mode].ink;
  const muted = refreshPalettes[t.mode].muted;

  return (
    <SectionCard label="Design lab" icon="premium">
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        Experimental. Only in development builds; testers always see Classic.
      </Text>
      <SegmentedControl options={DESIGNS} value={design} onChange={(v: DesignName) => void setDesign(v)} />
      <View style={{ gap: t.spacing.sm }}>
        {FONTS.map((f) => {
          const fam = refreshFamilies[f.value];
          const selected = design === "refresh" && refreshFont === f.value;
          return (
            <Pressable
              key={f.value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => {
                void setRefreshFont(f.value);
                if (design !== "refresh") void setDesign("refresh");
              }}
              style={({ pressed }) => ({
                borderWidth: selected ? 2 : 1,
                borderColor: selected ? t.color.primary : t.color.line,
                borderRadius: t.radius.md,
                padding: t.spacing.md,
                gap: 6,
                backgroundColor: t.color.surface,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <RNText style={{ fontFamily: fam.display, fontSize: 26, lineHeight: 31, letterSpacing: -0.7, color: ink }}>
                Find your next role
              </RNText>
              <RNText style={{ fontFamily: fam.uiMedium, fontSize: 16, lineHeight: 22, color: ink }}>
                Senior Product Designer
              </RNText>
              <RNText style={{ fontFamily: fam.ui, fontSize: 14, lineHeight: 20, color: muted }}>
                Rasm Studio · Dubai, UAE · 5–10 yrs exp
              </RNText>
              <RNText style={{ fontFamily: fam.ui, fontSize: 11, lineHeight: 15, color: muted, marginTop: 4 }}>
                {f.name}
                {selected ? "  ✓" : ""}
              </RNText>
            </Pressable>
          );
        })}
      </View>
    </SectionCard>
  );
}
