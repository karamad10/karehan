import { type ReactNode } from "react";
import { Pressable, View } from "react-native";
import { formatHeadline, formatJobTitle, formatLocation, COUNTRY_BY_CODE } from "@talentsouq/shared";
import { Avatar, Card, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { useSeekerProfile } from "./useSeekerProfile";

export type CvSection = "about" | "experience" | "education" | "skills" | "details" | "links";

type ProfileData = NonNullable<ReturnType<typeof useSeekerProfile>["data"]>;

function monthYear(date: string | null | undefined, language: string): string {
  if (!date) return "";
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00`);
  if (Number.isNaN(d.getTime())) return date.slice(0, 4);
  return new Intl.DateTimeFormat(language === "ar" ? "ar" : "en-GB", { month: "short", year: "numeric" }).format(d);
}

function Section({
  title,
  section,
  onEdit,
  children,
}: {
  title: string;
  section: CvSection;
  onEdit: (section: CvSection) => void;
  children: ReactNode;
}) {
  const t = useTheme();
  const { isRTL } = useI18n();
  return (
    <View style={{ gap: t.spacing.sm, paddingTop: t.spacing.md, borderTopWidth: 1, borderTopColor: t.color.line }}>
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold, color: t.color.primaryDeep, letterSpacing: 0.3 }}>
          {title}
        </Text>
        <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => onEdit(section)} hitSlop={12}>
          <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Edit</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

/**
 * The whole CV as one document: the profile laid out the way an employer
 * reads it, top to bottom, with an Edit link on every section.
 *
 * Testers finished filling in their details with no way to see the result as
 * a whole; the profile screen is a stack of separate cards. This is that
 * missing last look, shown before the CV is saved (setup) and from Profile.
 */
export function CvPreview({ data, onEdit }: { data: ProfileData; onEdit: (section: CvSection) => void }) {
  const t = useTheme();
  const i18n = useI18n();
  const row = i18n.isRTL ? "row-reverse" : "row";
  const { base, seeker, experience, education, skills, languages } = data;
  const country = seeker?.country_code ? COUNTRY_BY_CODE[seeker.country_code] : undefined;
  const place = formatLocation([seeker?.location, country ? (i18n.language === "ar" ? country.ar : country.en) : null].filter(Boolean).join(", "));
  const contact = [base?.email, seeker?.phone, place].filter(Boolean) as string[];
  const links = [seeker?.linkedin_url, seeker?.github_url, seeker?.website_url].filter(Boolean) as string[];
  const missing = (label: string) => (
    <Text style={{ color: t.color.subtle, fontSize: t.font.size.meta, fontStyle: "italic" }}>{label}</Text>
  );

  return (
    <Card style={{ gap: t.spacing.md }}>
      <View style={{ flexDirection: row, alignItems: "center", gap: t.spacing.md }}>
        <Avatar uri={base?.avatar_url} monogram={((base?.full_name ?? base?.email ?? "?")[0] ?? "?").toUpperCase()} size="lg" />
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text raw style={{ fontSize: t.font.size.lg, lineHeight: t.font.line.lg, fontFamily: t.font.family.display, color: t.color.ink }}>
            {base?.full_name || i18n.t("Add your name")}
          </Text>
          {seeker?.headline ? (
            <Text raw style={{ color: t.color.ink, fontSize: t.font.size.body }}>{formatHeadline(seeker.headline)}</Text>
          ) : null}
          {contact.length ? (
            <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro, lineHeight: t.font.line.micro }}>
              {contact.join("  ·  ")}
            </Text>
          ) : null}
        </View>
      </View>
      <Pressable accessibilityRole="button" onPress={() => onEdit("about")} hitSlop={8} style={{ alignSelf: i18n.isRTL ? "flex-end" : "flex-start" }}>
        <Text style={{ color: t.color.primary, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>Edit name, headline and contact</Text>
      </Pressable>

      <Section onEdit={onEdit} title="Summary" section="about">
        {seeker?.bio ? <Text raw style={{ color: t.color.ink, lineHeight: t.font.line.body }}>{seeker.bio}</Text> : missing("No summary yet.")}
      </Section>

      <Section onEdit={onEdit} title="Experience" section="experience">
        {experience.length
          ? experience.map((e: any) => (
              <View key={e.id} style={{ gap: 2 }}>
                <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>{formatJobTitle(e.title)}</Text>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
                  {`${e.company} · ${monthYear(e.start_date, i18n.language)} – ${e.is_current ? i18n.t("Present") : monthYear(e.end_date, i18n.language)}`}
                </Text>
                {e.description ? (
                  <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta, marginTop: 2 }}>
                    {e.description}
                  </Text>
                ) : null}
              </View>
            ))
          : missing("No experience yet.")}
      </Section>

      <Section onEdit={onEdit} title="Education" section="education">
        {education.length
          ? education.map((e: any) => (
              <View key={e.id} style={{ gap: 2 }}>
                <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                  {[e.degree, e.field_of_study].filter(Boolean).join(", ") || e.institution}
                </Text>
                <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
                  {[e.institution, e.end_year].filter(Boolean).join(" · ")}
                </Text>
              </View>
            ))
          : missing("No education yet.")}
      </Section>

      <Section onEdit={onEdit} title="Skills" section="skills">
        {skills.length ? (
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
            {skills.map((s) => s.name).filter(Boolean).join("  ·  ")}
          </Text>
        ) : (
          missing("No skills yet.")
        )}
      </Section>

      {(languages ?? []).length ? (
        <Section onEdit={onEdit} title="Languages" section="details">
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta }}>
            {(languages ?? []).map((l: any) => i18n.t(l.name ?? "")).filter(Boolean).join("  ·  ")}
          </Text>
        </Section>
      ) : null}

      <Section onEdit={onEdit} title="Links" section="links">
        {links.length ? (
          <Text raw style={{ color: t.color.ink, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>{links.join("\n")}</Text>
        ) : (
          missing("No links yet.")
        )}
      </Section>
    </Card>
  );
}

/** Where each section is edited on its own (outside the setup flow). */
export const CV_SECTION_ROUTE: Record<CvSection, string> = {
  about: "/(seeker)/p-about",
  experience: "/(seeker)/p-experience",
  education: "/(seeker)/p-education",
  skills: "/(seeker)/p-skills",
  details: "/(seeker)/p-details",
  links: "/(seeker)/p-links",
};
