import { ScrollView, View, Alert, Linking } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Screen, Text, SectionCard, Chip, SegmentedControl, SkeletonList, TimelineItem, FileRow, Button, Sheet, type SheetAction, SettingsRow, InfoRows } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { useAvatarUpload } from "../../src/profile/useAvatarUpload";
import { useFollowCounts } from "../../src/profile/usePublicProfile";
import { ProfileHero } from "../../src/profile/ProfileHero";
import { ProfileNudgeCard } from "../../src/profile/ProfileNudgeCard";
import { AboutBlock } from "../../src/profile/AboutBlock";
import { useQuickPick } from "../../src/profile/useQuickPick";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { ThemeSwitcher } from "../../src/theme/ThemeSwitcher";
import { DesignLab } from "../../src/theme/DesignLab";
import { useI18n } from "../../src/i18n/useI18n";
import { SignOutEverywhereButton } from "../../src/auth/SignOutEverywhereButton";
import { LINKS, openInApp } from "../../src/lib/links";
import { countryDisplayName } from "../../src/lib/countryOptions";
import { COUNTRY_BY_CODE, NOTICE_PERIOD_LABELS, NOTICE_PERIODS, VISA_STATUS_LABELS, VISA_STATUSES, formatCityCountry, formatHeadline, formatJobTitle } from "@talentsouq/shared";
import { formatDate } from "../../src/lib/formatDate";

/**
 * Two panes, not one column.
 *
 * Everything here was previously nine SectionCards stacked in a single scroll,
 * which put "Sign out" and "Delete account" a full screen-and-a-half below the
 * CV — and put six identical cards between the hero and anything actionable.
 * Nothing was added or removed; the account and legal blocks simply moved
 * behind a second tab.
 */
const TABS = [
  { value: "profile", label: "Profile" },
  { value: "settings", label: "Settings" },
] as const;
type Tab = (typeof TABS)[number]["value"];

export default function SeekerProfile() {
  const t = useTheme();
  const router = useRouter();
  const { signOut, deleteAccount, userId } = useAuth();
  const { t: translate, language } = useI18n();
  const { uid, data, completeness, persistCompleteness, isLoading, invalidate } = useSeekerProfile();
  const counts = useFollowCounts(userId ?? undefined);
  const quick = useQuickPick(() => invalidate());
  const [photoSheet, setPhotoSheet] = useState(false);
  const [tab, setTab] = useState<Tab>("profile");
  const avatar = useAvatarUpload({
    uid,
    bucket: "avatars",
    persist: async (url) => {
      if (!uid) return;
      const { error } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", uid);
      if (error) throw error;
      invalidate();
    },
  });
  // Reset the Profile tab to the top whenever it regains focus (audit #12) —
  // tabs stay mounted, so otherwise the previous scroll position sticks.
  const scrollRef = useRef<ScrollView>(null);
  useFocusEffect(
    useCallback(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, []),
  );

  // Switching panes swaps the whole column beneath the hero; landing halfway
  // down the new one would be disorienting.
  const selectTab = useCallback((next: Tab) => {
    setTab(next);
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, []);

  const confirmDelete = () =>
    Alert.alert(
      translate("Delete your account?"),
      translate("This permanently removes your profile, applications, and saved jobs. This cannot be undone."),
      [
        { text: translate("Cancel"), style: "cancel" },
        {
          text: translate("Delete"),
          style: "destructive",
          onPress: async () => {
            const { error } = await deleteAccount();
            if (error) Alert.alert(translate("Couldn't delete account"), error);
          },
        },
      ],
    );

  useEffect(() => {
    if (data && completeness !== (data.seeker?.completeness_pct ?? -1)) persistCompleteness.mutate(completeness);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- persistCompleteness is a mutation object that changes every render; including it would cause an infinite loop
  }, [completeness, data]);

  if (isLoading || !data) return <Screen><SkeletonList count={3} /></Screen>;
  const { base, seeker, experience, education, skills } = data;
  // The person's own name, never "Your profile": an account without one (email
  // sign-ups were never asked) is prompted to add it instead.
  const fullName = base?.full_name?.trim() || null;
  const country = seeker?.country_code ? COUNTRY_BY_CODE[seeker.country_code] : undefined;
  const locationLabel = formatCityCountry(seeker?.location, country ? (language === "ar" ? country.ar : country.en) : null) || null;
  const completenessInput = { hasPhoto:!!base?.avatar_url, hasHeadline:!!seeker?.headline, hasBio:!!seeker?.bio, experienceCount:experience.length, educationCount:education.length, skillCount:skills.length, hasCv:!!seeker?.cv_url };
  const hasDetails = !!(seeker?.nationality || seeker?.desired_salary || (data.languages ?? []).length);
  const hasLinks = !!(seeker?.linkedin_url || seeker?.github_url || seeker?.website_url);
  const cvName = seeker?.cv_file_name || translate("Your CV");
  const cvExt = (seeker?.cv_url ?? "").split(".").pop()?.toUpperCase() ?? "";
  const cvSub = [cvExt, seeker?.cv_uploaded_at ? translate("Uploaded {date}", { date: formatDate(seeker.cv_uploaded_at, language) }) : null].filter(Boolean).join(" · ");

  return (
    <TabScreen
      title="Profile"
      eyebrow="Account"
      notifTo="/(seeker)/notifications"
      messagesTo="/(seeker)/messages"
      scrollRef={scrollRef}
    >
      {quick.sheet}
      <ProfileHero
        name={fullName ?? translate("Add your name")}
        monogram={fullName?.[0] ?? base?.email?.[0] ?? undefined}
        onName={fullName ? undefined : () => router.push("/(seeker)/p-about")}
        avatarUrl={base?.avatar_url}
        roleLabel={translate("Job seeker")}
        subtitle={seeker?.headline ? formatHeadline(seeker.headline) : translate("Add a headline")}
        bio={seeker?.bio}
        onEditBio={() => router.push("/(seeker)/p-about")}
        location={locationLabel}
        followers={counts.data?.followers ?? 0}
        following={counts.data?.following ?? 0}
        onFollowers={() => router.push({ pathname: "/(seeker)/follows-list", params: { id: userId ?? "", kind: "followers" } })}
        onFollowing={() => router.push({ pathname: "/(seeker)/follows-list", params: { id: userId ?? "", kind: "following" } })}
        onEditAvatar={() => setPhotoSheet(true)}
        avatarBusy={avatar.uploading}
      />
      <Sheet
        visible={photoSheet}
        onClose={() => setPhotoSheet(false)}
        title="Profile photo"
        actions={[
          { label: "Take photo", icon: "camera", onPress: avatar.takePhoto },
          { label: "Choose from library", icon: "image", onPress: avatar.changePhoto },
          ...(base?.avatar_url ? [{ label: "Remove photo", icon: "trash", onPress: avatar.remove, destructive: true }] as SheetAction[] : []),
          { label: "Edit name & details", icon: "edit", onPress: () => router.push("/(seeker)/p-about") },
        ]}
      />

      {/* The progress nudge sits right under the identity, above both panes:
          for a new account it is the next thing to do. One card, every pending
          action listed: the count and the list can no longer disagree. */}
      <ProfileNudgeCard
        input={completenessInput}
        onAddPhoto={() => setPhotoSheet(true)}
        onGuidedSetup={() => router.push("/(seeker)/profile-setup")}
      />

      <SegmentedControl options={TABS} value={tab} onChange={selectTab} />

      {tab === "profile" ? (
        <>

          {t.design !== "refresh" ? (
            <AboutBlock text={seeker?.bio} emptyText="Tell employers about yourself." onEdit={() => router.push("/(seeker)/p-about")} />
          ) : null}

          <SectionCard label="Experience" icon="briefcase" action="+ Add" onAction={() => router.push("/(seeker)/p-experience")}>
            {experience.length ? experience.map((e: any) => (
              <TimelineItem key={e.id} title={formatJobTitle(e.title)} meta={`${e.company} · ${e.start_date?.slice(0,4)} — ${e.is_current ? "Present" : (e.end_date?.slice(0,4) ?? "")}`} />
            )) : <Text style={{ color: t.color.muted }}>No experience yet.</Text>}
          </SectionCard>

          <SectionCard label="Education" icon="education" action="+ Add" onAction={() => router.push("/(seeker)/p-education")}>
            {education.length ? education.map((e: any) => (
              <TimelineItem key={e.id} title={e.degree ? `${e.degree}` : e.institution} meta={`${e.institution} · ${e.end_year ?? ""}`} />
            )) : <Text style={{ color: t.color.muted }}>No education yet.</Text>}
          </SectionCard>

          <SectionCard label="Skills" icon="skills" action="+ Add" onAction={() => router.push("/(seeker)/p-skills")}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: t.spacing.sm }}>
              {skills.length ? skills.map((s: any) => <Chip key={s.id} label={s.name} />) : <Text style={{ color: t.color.muted }}>No skills yet.</Text>}
            </View>
          </SectionCard>

          <SectionCard label="Details" icon="person" action={hasDetails ? "Edit" : "+ Add"} onAction={() => router.push("/(seeker)/p-details")}>
            {/* Visa and notice period edit in place (tap the row); the rest open Details. */}
            <InfoRows
                rows={[
                  { label: "Nationality", value: countryDisplayName(seeker?.nationality, language) },
                  {
                    label: "Visa",
                    value: seeker?.visa_status ? translate(VISA_STATUS_LABELS[seeker.visa_status as keyof typeof VISA_STATUS_LABELS] ?? seeker.visa_status) : null,
                    emptyText: "Add",
                    onPress: () =>
                      quick.open({
                        title: translate("Visa / residency status"),
                        selected: seeker?.visa_status,
                        options: VISA_STATUSES.map((v) => ({ value: v, label: translate(VISA_STATUS_LABELS[v]) })),
                        save: (v) => supabase.from("job_seeker_profiles").update({ visa_status: v as (typeof VISA_STATUSES)[number] }).eq("profile_id", uid!).then((r) => ({ error: r.error })),
                      }),
                  },
                  {
                    label: "Notice period",
                    value: seeker?.notice_period ? translate(NOTICE_PERIOD_LABELS[seeker.notice_period as keyof typeof NOTICE_PERIOD_LABELS] ?? seeker.notice_period) : null,
                    emptyText: "Add",
                    onPress: () =>
                      quick.open({
                        title: translate("Notice period"),
                        selected: seeker?.notice_period,
                        options: NOTICE_PERIODS.map((v) => ({ value: v, label: translate(NOTICE_PERIOD_LABELS[v]) })),
                        save: (v) => supabase.from("job_seeker_profiles").update({ notice_period: v as (typeof NOTICE_PERIODS)[number] }).eq("profile_id", uid!).then((r) => ({ error: r.error })),
                      }),
                  },
                  {
                    label: "Expected salary",
                    value: seeker?.desired_salary ? `${seeker.desired_salary.toLocaleString("en-US")} ${seeker.desired_salary_currency ?? ""}`.trim() : null,
                  },
                  {
                    label: "Languages",
                    value: (data.languages ?? []).map((l: any) => l.name).filter(Boolean).map((n: string) => translate(n)).join(language === "ar" ? "، " : ", ") || null,
                  },
                ]}
              />
          </SectionCard>

          <SectionCard label="CV / Résumé" icon="doc" action={seeker?.cv_url ? "Replace" : "+ Add"} onAction={() => router.push("/(seeker)/p-about")}>
            {seeker?.cv_url
              ? <FileRow name={cvName} sub={cvSub} actionLabel="View" onAction={() => router.push("/(seeker)/cv-view")} />
              : <Text style={{ color: t.color.muted }}>Upload your CV (PDF or Word, max 10 MB).</Text>}
            <SettingsRow icon="doc" label="Preview your full CV" onPress={() => router.push("/(seeker)/cv-preview")} />
            <Button
              label={seeker?.cv_url ? "Fill my profile from my CV" : "Upload CV and fill my profile"}
              icon="ai"
              variant="secondary"
              size="sm"
              onPress={() => router.push("/(seeker)/cv-import")}
            />
          </SectionCard>

          <SectionCard label="Links" icon="link" action={hasLinks ? "Edit" : "+ Add"} onAction={() => router.push("/(seeker)/p-links")}>
            {(() => {
              const links = [
                { label: "LinkedIn", url: seeker?.linkedin_url },
                { label: "GitHub", url: seeker?.github_url },
                { label: "Website", url: seeker?.website_url },
              ].filter((l): l is { label: string; url: string } => !!l.url);
              if (!links.length)
                return <Text style={{ color: t.color.muted }}>Add LinkedIn, GitHub, or a website.</Text>;
              const open = (url: string) => {
                const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
                Linking.openURL(href).catch(() => Alert.alert(translate("Couldn't open link")));
              };
              return (
                <View style={{ gap: t.spacing.sm }}>
                  {links.map((l) => (
                    <Text
                      key={l.label}
                      raw
                      onPress={() => open(l.url)}
                      style={{ color: t.color.primary, fontSize: t.font.size.body }}
                    >
                      {l.label}
                    </Text>
                  ))}
                </View>
              );
            })()}
          </SectionCard>

        </>
      ) : (
        <>
          <SectionCard label="Your activity" icon="news">
            <SettingsRow icon="news" label="My Posts" onPress={() => router.push("/(seeker)/my-posts")} />
            <SettingsRow icon="block" label="Blocked users" onPress={() => router.push("/(seeker)/blocked-users")} />
          </SectionCard>

          <SectionCard label="Preferences" icon="settings">
            <View style={{ gap: t.spacing.ms }}>
              <LanguageSwitcher />
              <ThemeSwitcher />
            </View>
          </SectionCard>

          <DesignLab />

          <SectionCard label="Legal" icon="doc">
            <View style={{ gap: t.spacing.sm }}>
              <Text
                style={{ color: t.color.primary, fontSize: t.font.size.body }}
                onPress={() => router.push("/(seeker)/about")}
              >
                {translate("About TalentSouq")}
              </Text>
              <Text
                style={{ color: t.color.primary, fontSize: t.font.size.body }}
                onPress={() => openInApp(LINKS.privacy)}
              >
                {translate("Privacy Policy")}
              </Text>
              <Text
                style={{ color: t.color.primary, fontSize: t.font.size.body }}
                onPress={() => openInApp(LINKS.terms)}
              >
                {translate("Terms of Service")}
              </Text>
            </View>
          </SectionCard>

          <SectionCard label="Account" icon="person">
            <View style={{ gap: t.spacing.ms }}>
              <Button label="Sign out" icon="signout" variant="secondary" onPress={signOut} />
              <SignOutEverywhereButton />
              <Button label="Delete account" icon="trash" variant="destructive" onPress={confirmDelete} />
            </View>
          </SectionCard>
        </>
      )}
    </TabScreen>
  );
}
