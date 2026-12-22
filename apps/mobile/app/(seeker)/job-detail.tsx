import { useEffect } from "react";
import { Share, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Linking from "expo-linking";
import { Screen, Display, Text, Button, Chip, JobCard, SectionCard, SkeletonList, Avatar, StatusPill, formatSalaryShort, matchLabel } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { jobShareUrl } from "../../src/lib/links";
import { supabase } from "../../src/lib/supabase";
import { useJob } from "../../src/jobs/useJob";
import { useJobFeed } from "../../src/jobs/useJobFeed";
import { useBookmarks } from "../../src/jobs/useBookmarks";
import { useApplicationForJob } from "../../src/applications/useApplicationForJob";
import { useWithdrawApplication } from "../../src/applications/useWithdrawApplication";
import { useApply } from "../../src/applications/useApply";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { formatExperience } from "../../src/jobs/experience";
import { employmentTypeLabel, formatJobTitle, formatLocation, jobCompanyLabel, jobMatchScore, locationModeLabel } from "@talentsouq/shared";
import { formatDate } from "../../src/lib/formatDate";
import { SafetyMenu } from "../../src/safety/SafetyMenu";
import { JobDetailRefresh, Section, ageLabel } from "../../src/jobs/JobDetailRefresh";

export default function JobDetail() {
  const t = useTheme();
  const i18n = useI18n();
  const insets = useSafeAreaInsets();
  const { id, src, s: sendId } = useLocalSearchParams<{ id: string; src?: string; s?: string }>();
  const fromEmail = src === "email" && !!sendId;
  // Opened from a job match email: count the click once (the RPC ignores any
  // pair that was never sent, and only the first click is kept).
  useEffect(() => {
    if (fromEmail && id) supabase.rpc("log_job_match_click", { p_send_id: sendId!, p_job_id: id }).then(() => {});
  }, [fromEmail, id, sendId]);
  const router = useRouter();
  const { data, isLoading } = useJob(id);
  const { isBookmarked, toggle } = useBookmarks();
  const { data: myApp } = useApplicationForJob(id);
  const { confirmWithdraw, pendingId } = useWithdrawApplication();
  const { applyExternal } = useApply();
  const seekerProfile = useSeekerProfile();
  const category = (data?.job as any)?.category;
  const similar = useJobFeed({ categories: category ? [category] : undefined }, { enabled: !!category });

  if (isLoading || !data?.job) {
    return (
      <Screen>
        <SkeletonList count={2} />
      </Screen>
    );
  }

  const j: any = data.job;
  const c: any = data.company ?? {};
  // Show Arabic content when the AR locale is active and a translation exists,
  // otherwise fall back to the base field (audit #14). Text keeps natural
  // direction so mixed AR/EN paragraphs render correctly.
  const jobTitle = i18n.language === "ar" && j.title_ar ? j.title_ar : formatJobTitle(j.title);
  const jobDescription = i18n.language === "ar" && j.description_ar ? j.description_ar : j.description;
  const descriptionIsTranslated = i18n.language === "ar" && !!j.description_ar;
  const sal = j.salary_min
    ? `${j.salary_currency ?? ""} ${j.salary_min}${j.salary_max ? `–${j.salary_max}` : ""}`.trim()
    : i18n.t("Not disclosed");
  const similarJobs = (similar.data?.pages.flat() ?? []).filter((s: any) => s.id !== j.id).slice(0, 4);
  const seekerSkillNames = (seekerProfile.data?.skills ?? []).map((s: any) => s.name).filter(Boolean);
  const seekerLocation = seekerProfile.data?.seeker?.location ?? null;
  const match = jobMatchScore({ jobSkillIds: data.skills, seekerSkillIds: seekerSkillNames, jobLocationText: j.location_text, seekerLocation });

  // A confidential posting names the agency ("Client of …"), never the client.
  const companyLine = jobCompanyLabel({ companyName: c.company_name, isConfidential: j.is_confidential }, i18n.language);

  const onShare = async () => {
    // A real HTTPS link (not the raw custom scheme) so messaging apps linkify it
    // and it opens the app via universal/App Links, or the web fallback (#17).
    const url = jobShareUrl(j.id);
    const heading = companyLine
      ? i18n.t("{title} at {company}", { title: jobTitle, company: companyLine })
      : jobTitle;
    try {
      await Share.share({ message: `${heading}\n${url}`, url });
    } catch {
      /* user dismissed */
    }
  };

  const safety = j.employer_id ? (
    <SafetyMenu variant="link" target={{ type: "job", id: j.id }} user={{ id: j.employer_id, name: c.company_name }} />
  ) : null;
  const similarList = similarJobs.map((s: any) => (
    <JobCard
      key={s.id}
      job={s}
      company={s.company}
      bookmarked={isBookmarked(s.id)}
      match={jobMatchScore({ jobSkillIds: s.skillNames, seekerSkillIds: seekerSkillNames, jobLocationText: s.location_text, seekerLocation })}
      onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: s.id } })}
      onBookmark={() => { void toggle(s); }}
    />
  ));
  const goApply = () =>
    router.push({ pathname: "/(seeker)/apply", params: { jobId: j.id, title: j.title, ...(fromEmail ? { src: "email" } : {}) } });

  if (t.design === "refresh") {
    // The period goes in the label ("Per month") so the value stays short.
    const shortSal = formatSalaryShort(j.salary_min, j.salary_max, j.salary_currency, null, i18n.isRTL, i18n.t);
    const salaryLabel = j.salary_period === "month" ? "Per month" : j.salary_period === "year" ? "Per year" : j.salary_period === "hour" ? "Per hour" : "Salary";
    const experience = formatExperience(j.experience_min, j.experience_max, i18n.t);
    const matchText = matchLabel(match);
    const posted = ageLabel(j.created_at, i18n.t);
    // Up to three facts; match when there is one, otherwise experience.
    const stats = [
      { value: shortSal ?? i18n.t("Not disclosed"), label: salaryLabel },
      matchText ? { value: i18n.t(matchText.replace(/ match$/, "")), label: "Match" } : experience ? { value: experience, label: "Experience" } : null,
      posted ? { value: posted, label: "Posted" } : null,
    ].filter(Boolean) as { value: string; label: string }[];
    const meta = [
      j.employment_type ? i18n.t(employmentTypeLabel(j.employment_type) ?? "") : null,
      j.location_mode ? i18n.t(locationModeLabel(j.location_mode) ?? "") : null,
      matchText && experience ? experience : null,
      j.application_deadline ? i18n.t("Closes {date}", { date: formatDate(j.application_deadline, i18n.language) }) : null,
    ].filter(Boolean).join(" · ");
    const apply = myApp ? (
      myApp.status === "submitted" ? (
        <Button label="Withdraw" variant="secondary" fill loading={pendingId === myApp.id} onPress={() => confirmWithdraw(myApp.id)} />
      ) : (
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: t.spacing.sm, minHeight: 48 }}>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>{i18n.t("Applied")}</Text>
          <StatusPill status={myApp.status} />
        </View>
      )
    ) : j.apply_url ? (
      <Button
        label="Apply on company site"
        icon="globe"
        fill
        onPress={async () => {
          await applyExternal(j.id, fromEmail ? "email" : null);
          Linking.openURL(j.apply_url).catch(() => {});
        }}
      />
    ) : (
      <Button label="Apply now" fill onPress={goApply} />
    );
    return (
      <JobDetailRefresh
        title={jobTitle}
        companyName={c.company_name}
        companyLogo={c.logo_url}
        where={[companyLine, formatLocation(j.location_text)].filter(Boolean).join(" · ")}
        meta={meta}
        stats={stats}
        description={jobDescription}
        descriptionNote={i18n.language === "ar" && !descriptionIsTranslated ? i18n.t("Shown in the original language") : null}
        skills={data.skills}
        companyAbout={c.description}
        companyAboutLabel={i18n.t("About {company}", { company: c.company_name ?? i18n.t("the company") })}
        bookmarked={isBookmarked(j.id)}
        onBookmark={() => { void toggle(j); }}
        onShare={onShare}
        apply={apply}
        footer={
          <>
            {safety ? <View style={{ alignItems: "center" }}>{safety}</View> : null}
            {similarJobs.length ? (
              <Section label="Similar jobs">
                <View style={{ gap: t.spacing.ms }}>{similarList}</View>
              </Section>
            ) : null}
          </>
        }
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.color.paper }}>
      <ScrollView
        style={{ backgroundColor: t.color.paper }}
        contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: 120 }}
      >
        <Display raw style={{ fontSize: t.font.size.display }}>{jobTitle}</Display>
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
          <Avatar uri={c.logo_url} monogram={(c.company_name?.[0] ?? "•").toUpperCase()} size={44} logo />
          <Text raw style={{ color: t.color.muted }}>
            {[companyLine, formatLocation(j.location_text)].filter(Boolean).join(" · ")}
          </Text>
        </View>
        <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
          {[
            j.employment_type ? i18n.t(employmentTypeLabel(j.employment_type) ?? "") : null,
            j.location_mode ? i18n.t(locationModeLabel(j.location_mode) ?? "") : null,
            formatExperience(j.experience_min, j.experience_max, i18n.t),
            sal,
            j.application_deadline
              ? i18n.t("Closes {date}", { date: formatDate(j.application_deadline, i18n.language) })
              : null,
          ].filter(Boolean).join(" · ")}
        </Text>
        {match > 0 ? (
          <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 8 }}>
            <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>{i18n.t("Job Match")}</Text>
            <View style={{ flexDirection: "row", gap: 4 }}>
              {[1, 2, 3, 4, 5].map((n) => (
                <View key={n} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: n <= match ? t.color.primary : t.color.line }} />
              ))}
            </View>
          </View>
        ) : null}
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
          <View style={{ flex: 1 }}>
            <Button
              label={isBookmarked(j.id) ? "Saved" : "Save job"}
              icon="bookmark"
              variant="secondary"
              size="sm"
              onPress={() => { void toggle(j); }}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Button label="Share" icon="link" variant="secondary" size="sm" onPress={onShare} />
          </View>
        </View>
        <SectionCard label="Description" icon="doc">
          <Text raw style={{ color: t.color.ink }}>{jobDescription}</Text>
          {i18n.language === "ar" && !descriptionIsTranslated ? (
            <Text style={{ color: t.color.muted, fontSize: t.font.size.micro, marginTop: 4 }}>Shown in the original language</Text>
          ) : null}
        </SectionCard>
        {data.skills.length ? (
          <SectionCard label="Required skills" icon="skills">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
              {data.skills.map((s: string) => (
                <Chip key={s} label={s} />
              ))}
            </View>
          </SectionCard>
        ) : null}
        {c.description ? (
          <SectionCard label={i18n.t("About {company}", { company: c.company_name ?? i18n.t("the company") })} icon="company">
            <Text raw style={{ color: t.color.ink }}>{c.description}</Text>
          </SectionCard>
        ) : null}
        {/* Report the listing or block the employer (guideline 1.2). */}
        {j.employer_id ? (
          <SafetyMenu
            variant="link"
            target={{ type: "job", id: j.id }}
            user={{ id: j.employer_id, name: c.company_name }}
          />
        ) : null}
        {similarJobs.length ? (
          <View style={{ gap: t.spacing.sm }}>
            <Text style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, color: t.color.ink, fontFamily: t.font.family.uiBold }}>
              {i18n.t("Similar jobs")}
            </Text>
            {similarJobs.map((s: any) => (
              <JobCard
                key={s.id}
                job={s}
                company={s.company}
                bookmarked={isBookmarked(s.id)}
                match={jobMatchScore({ jobSkillIds: s.skillNames, seekerSkillIds: seekerSkillNames, jobLocationText: s.location_text, seekerLocation })}
                onPress={() => router.push({ pathname: "/(seeker)/job-detail", params: { id: s.id } })}
                onBookmark={() => { void toggle(s); }}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>

      <View
        style={{
          flexDirection: i18n.isRTL ? "row-reverse" : "row",
          alignItems: "center",
          gap: t.spacing.md,
          paddingHorizontal: t.spacing.md,
          paddingTop: t.spacing.sm,
          paddingBottom: Math.max(insets.bottom, t.spacing.sm),
          backgroundColor: t.color.surface,
          borderTopColor: t.color.line,
          borderTopWidth: 1,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: t.font.size.meta, lineHeight: t.font.line.meta, color: t.color.muted }}>
            {i18n.t("Salary")}
          </Text>
          <Text raw numberOfLines={1} style={{ fontSize: t.font.size.title, lineHeight: t.font.line.title, fontFamily: t.font.family.uiBold }}>{sal}</Text>
        </View>
        {myApp ? (
          myApp.status === "submitted" ? (
            <View style={{ flexShrink: 0 }}>
              <Button label="Withdraw" variant="secondary" loading={pendingId === myApp.id} onPress={() => confirmWithdraw(myApp.id)} />
            </View>
          ) : (
            <View style={{ alignItems: i18n.isRTL ? "flex-start" : "flex-end", gap: 4 }}>
              <Text raw style={{ color: t.color.muted, fontSize: t.font.size.micro }}>{i18n.t("Applied")}</Text>
              <StatusPill status={myApp.status} />
            </View>
          )
        ) : j.apply_url ? (
          <View style={{ flexShrink: 0 }}>
            <Button
              label="Apply on company site"
              icon="globe"
              onPress={async () => {
                await applyExternal(j.id, fromEmail ? "email" : null);
                Linking.openURL(j.apply_url).catch(() => {});
              }}
            />
          </View>
        ) : (
          <View style={{ flexShrink: 0 }}>
            <Button label="Apply" icon="send" onPress={() => router.push({ pathname: "/(seeker)/apply", params: { jobId: j.id, title: j.title, ...(fromEmail ? { src: "email" } : {}) } })} />
          </View>
        )}
      </View>
    </View>
  );
}
