import { View } from "react-native";
import { VISA_STATUS_LABELS } from "@talentsouq/shared";
import { Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { ReasonPart } from "./api";

/** Where a score sits: drives the badge's ground. 75+ strong, 50–74 fair, below 50 weak. */
export function scoreBand(score: number): "strong" | "fair" | "weak" {
  return score >= 75 ? "strong" : score >= 50 ? "fair" : "weak";
}

/**
 * The 0–100 match score as a badge. Brand green, never the accent orange:
 * that colour means Featured and nothing else.
 */
export function ScoreBadge({ score }: { score: number }) {
  const t = useTheme();
  const i18n = useI18n();
  const band = scoreBand(score);
  const ground = band === "strong" ? t.color.primary : band === "fair" ? t.color.primaryTint : t.color.slateTint;
  const ink = band === "strong" ? t.color.onPrimary : band === "fair" ? t.color.onPrimaryTint : t.color.slate;
  return (
    <View
      accessible
      accessibilityLabel={i18n.t("Match score {score} out of 100", { score })}
      style={{ minWidth: 52, paddingHorizontal: 8, paddingVertical: 6, borderRadius: t.radius.md, backgroundColor: ground, alignItems: "center" }}
    >
      <Text raw style={{ color: ink, fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, lineHeight: t.font.line.title }}>
        {String(score)}
      </Text>
      <Text style={{ color: ink, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>match</Text>
    </View>
  );
}

/** One part of a reason line, in the user's language. */
export function reasonPartText(part: ReasonPart, tr: (key: string, vars?: Record<string, string | number>) => string): string {
  switch (part.code) {
    case "skills": return tr("{matched} of {total} skills", { matched: part.matched, total: part.total });
    case "title_fits": return tr("title fits");
    case "related": return tr("related experience");
    case "salary_fits": return tr("salary fits");
    case "salary_slightly_above": return tr("salary a little above range");
    case "salary_above": return tr("salary above range");
    case "less_experience": return tr("less experience than asked");
    case "years": return tr("{years} yrs experience", { years: part.years });
    case "remote": return tr("remote");
    case "place": return part.text;
    case "visa": return tr(VISA_STATUS_LABELS[part.visa]);
  }
}

/** "8 of 9 skills · salary fits · Dubai" */
export function ReasonLine({ parts }: { parts: ReasonPart[] }) {
  const t = useTheme();
  const i18n = useI18n();
  const line = parts.map((p) => reasonPartText(p, i18n.t)).join(" · ");
  if (!line) return null;
  return (
    <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
      {line}
    </Text>
  );
}

/** Matched skills as filled tags, missing ones listed quietly after them. */
export function SkillFit({ matched, missing }: { matched: string[]; missing: string[] }) {
  const t = useTheme();
  const i18n = useI18n();
  if (!matched.length && !missing.length) return null;
  return (
    <View style={{ gap: 6 }}>
      {matched.length ? (
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 6 }}>
          {matched.slice(0, 5).map((s) => (
            <View key={s} style={{ backgroundColor: t.color.primaryTint, borderRadius: t.radius.chip, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text raw style={{ color: t.color.onPrimaryTint, fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold }}>
                {`✓ ${s}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {missing.length ? (
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
          {i18n.t("Missing: {skills}", { skills: missing.slice(0, 4).join(", ") })}
        </Text>
      ) : null}
    </View>
  );
}
