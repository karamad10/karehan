import { useState } from "react";
import { Alert, Pressable, RefreshControl, View } from "react-native";
import { isSupportedVideoUrl, isValidSlug, slugify } from "@talentsouq/shared";
import {
  Button, Checkbox, EmptyState, ErrorState, FormNotice, IconButton, Input, KeyboardFormScrollView, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { formatDate } from "../../src/lib/formatDate";
import { useOrganization } from "../../src/employer/useOrganization";
import { useCareerPage, useCompanyMedia } from "../../src/employer/useCompanyMedia";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useBrandingGrant } from "../../src/employer/useBrandingGrant";
import { errorText } from "../../src/lib/userError";

/** The public career-page host. Kept beside the slug field so the employer can
 *  see the address they are actually publishing. */
const CAREERS_BASE = "https://talentsouq.it.com/careers";

/**
 * Employer Branding (spec Section 7).
 *
 * The career page itself is a public web route on the admin app — a candidate
 * reading it is not logged in and may not have the app. This screen manages
 * what that page contains.
 */
export default function Branding() {
  const t = useTheme();
  const i18n = useI18n();
  const { allows } = useOrganization();
  const { data: company } = useEmployerProfile();
  const career = useCareerPage();
  const media = useCompanyMedia();
  const grant = useBrandingGrant();

  const canManage = allows("branding.manage");

  // Each field is null until the user touches it, so the saved value (or a
  // suggestion derived from the company name) shows through. Deriving rather
  // than seeding via an effect avoids clobbering edits when the query refetches.
  const [slugDraft, setSlugDraft] = useState<string | null>(null);
  const [headlineDraft, setHeadlineDraft] = useState<string | null>(null);
  const [introDraft, setIntroDraft] = useState<string | null>(null);
  const [enabledDraft, setEnabledDraft] = useState<boolean | null>(null);
  const [savingPage, setSavingPage] = useState(false);

  const saved = career.settings;
  const slug = slugDraft ?? saved?.career_page_slug ?? slugify((company as any)?.company_name ?? "");
  const headline = headlineDraft ?? saved?.career_page_headline ?? "";
  const intro = introDraft ?? saved?.career_page_intro ?? "";
  const enabled = enabledDraft ?? !!saved?.career_page_enabled;
  const setSlug = setSlugDraft;
  const setHeadline = setHeadlineDraft;
  const setIntro = setIntroDraft;
  const setEnabled = setEnabledDraft;

  const [storyTitle, setStoryTitle] = useState("");
  const [storyBody, setStoryBody] = useState("");
  const [storyAuthor, setStoryAuthor] = useState("");
  const [videoTitle, setVideoTitle] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [busy, setBusy] = useState(false);

  if (career.isLoading || media.isLoading) {
    return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><SkeletonList count={3} /></View>;
  }
  if (career.isError || media.isError) {
    return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.screenPadding }}><ErrorState onRetry={() => { career.refetch(); media.refetch(); }} /></View>;
  }

  const savePage = async () => {
    const cleaned = slugify(slug);
    if (enabled && !isValidSlug(cleaned)) {
      Alert.alert(
        i18n.t("Check the web address"),
        i18n.t("Use 3-60 letters, numbers, or hyphens. Some words are reserved."),
      );
      return;
    }
    setSavingPage(true);
    try {
      await career.save({
        career_page_enabled: enabled,
        career_page_slug: cleaned || null,
        career_page_headline: headline.trim() || null,
        career_page_intro: intro.trim() || null,
      });
      setSlugDraft(cleaned);
      Alert.alert(i18n.t("Saved"), enabled ? `${CAREERS_BASE}/${cleaned}` : i18n.t("Your career page is hidden."));
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't save the career page"), errorText(e, i18n.t));
    } finally {
      setSavingPage(false);
    }
  };

  const addStory = async () => {
    if (!storyTitle.trim() || !storyBody.trim()) {
      Alert.alert(i18n.t("Missing details"), i18n.t("A story needs a title and some text."));
      return;
    }
    setBusy(true);
    try {
      await media.create({
        kind: "story", title: storyTitle.trim(), body: storyBody.trim(),
        author_name: storyAuthor.trim() || undefined,
      });
      setStoryTitle(""); setStoryBody(""); setStoryAuthor("");
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't add the story"), errorText(e, i18n.t));
    } finally { setBusy(false); }
  };

  const addVideo = async () => {
    if (!videoTitle.trim()) {
      Alert.alert(i18n.t("Missing details"), i18n.t("Give the video a title."));
      return;
    }
    if (!isSupportedVideoUrl(videoUrl.trim())) {
      Alert.alert(i18n.t("Check the link"), i18n.t("Paste a YouTube or Vimeo link."));
      return;
    }
    setBusy(true);
    try {
      await media.create({ kind: "video", title: videoTitle.trim(), video_url: videoUrl.trim() });
      setVideoTitle(""); setVideoUrl("");
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't add the video"), errorText(e, i18n.t));
    } finally { setBusy(false); }
  };

  const stories = media.items.filter((m) => m.kind === "story");
  const videos = media.items.filter((m) => m.kind === "video");

  const mediaRow = (m: (typeof media.items)[number]) => (
    <View
      key={m.id}
      style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 9 }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{m.title}</Text>
        <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: m.is_published ? t.color.successDeep : t.color.muted }}>
          {m.is_published ? i18n.t("Published") : i18n.t("Draft")}
          {m.author_name ? ` · ${m.author_name}` : ""}
        </Text>
      </View>
      {canManage ? (
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={m.is_published ? i18n.t("Unpublish") : i18n.t("Publish")}
            onPress={() => media.setPublished(m.id, !m.is_published).catch(() =>
              Alert.alert(i18n.t("Couldn't update it"), i18n.t("Please try again.")))}
            style={{
              minHeight: 40,
              justifyContent: "center",
              paddingHorizontal: t.spacing.ms,
              borderRadius: t.radius.chip,
              backgroundColor: m.is_published ? t.color.surface2 : t.color.success,
              borderWidth: m.is_published ? 1 : 0,
              borderColor: t.color.line,
            }}
          >
            <Text raw style={{ fontSize: t.font.size.micro, fontFamily: t.font.family.uiBold, color: m.is_published ? t.color.muted : t.color.onPrimary }}>
              {m.is_published ? i18n.t("Unpublish") : i18n.t("Publish")}
            </Text>
          </Pressable>
          <IconButton
            icon="trash"
            label="Remove"
            tone="danger"
            onPress={() => media.remove(m.id).catch(() =>
              Alert.alert(i18n.t("Couldn't remove it"), i18n.t("Please try again.")))}
          />
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.screenPadding, gap: t.spacing.md, paddingBottom: t.spacing.xl * 2 }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={media.isRefetching} onRefresh={() => { career.refetch(); media.refetch(); }} />}
    >
      <PageTitle title="Employer branding" eyebrow="Find" />

      {/* Branding is free for the first 12 months after the account is created,
          then becomes a paid add-on. Saying so two months out is the difference
          between an upsell and a surprise. */}
      {grant.data?.endingSoon ? (
        <FormNotice
          tone="info"
          title="Branding is free for a little longer"
          message={i18n.t(
            "Your career page and logo are included until {date}. After that, employer branding becomes a paid add-on — or it stays included on Premium.",
            { date: formatDate(grant.data.freeUntil, i18n.language) },
          )}
        />
      ) : null}
      {grant.data && !grant.data.included ? (
        <FormNotice
          tone="info"
          title="Employer branding is a paid add-on"
          message="Your free branding period has ended. Talk to us about adding it, or move to Premium, which includes it."
        />
      ) : null}

      <SectionCard label="Career page" icon="globe">
        <View style={{ gap: t.spacing.sm }}>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            A public page candidates can open without the app, listing your open roles.
          </Text>
          {canManage ? (
            <>
              <Checkbox
                label={i18n.t("Publish my career page")}
                value={enabled}
                onValueChange={setEnabled}
              />
              <Input
                label="Web address"
                value={slug}
                onChangeText={setSlug}
                autoCapitalize="none"
                placeholder="acme-recruiting"
              />
              <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                {`${CAREERS_BASE}/${slugify(slug) || "your-company"}`}
              </Text>
              <Input label="Headline" value={headline} onChangeText={setHeadline} placeholder="Build the future of logistics with us" />
              <Input label="Introduction" value={intro} onChangeText={setIntro} multiline maxLength={2000} placeholder="A short paragraph about working here…" />
              <Button label="Save career page" icon="check" loading={savingPage} onPress={savePage} />
            </>
          ) : (
            /* Without branding.manage the page is still worth seeing, just not editing. */
            <>
              <Text raw style={{ fontSize: t.font.size.meta, color: enabled ? t.color.successDeep : t.color.muted }}>
                {enabled ? i18n.t("Published") : i18n.t("Your career page is hidden.")}
              </Text>
              {enabled && slug ? (
                <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                  {`${CAREERS_BASE}/${slug}`}
                </Text>
              ) : null}
              {headline ? <Text raw style={{ fontSize: t.font.size.body, color: t.color.ink }}>{headline}</Text> : null}
            </>
          )}
        </View>
      </SectionCard>

      <SectionCard label="Employee stories" count={stories.length} icon="news">
        {stories.length === 0 ? <EmptyState icon="news" title="No stories yet" body="Let your team describe what working here is actually like." /> : null}
        <View style={{ gap: 2 }}>{stories.map(mediaRow)}</View>
        {canManage ? (
          <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
            <Input label="Story title" value={storyTitle} onChangeText={setStoryTitle} placeholder="Why I joined" />
            <Input label="Author" value={storyAuthor} onChangeText={setStoryAuthor} placeholder="Layla, Engineering" />
            <Input label="Story" value={storyBody} onChangeText={setStoryBody} multiline maxLength={8000} placeholder="In their own words…" />
            <Button label="Add story" icon="add" variant="secondary" loading={busy} onPress={addStory} />
          </View>
        ) : null}
      </SectionCard>

      <SectionCard label="Corporate videos" count={videos.length} icon="video">
        {videos.length === 0 ? <EmptyState icon="video" title="No videos yet" body="Paste a YouTube or Vimeo link to show your workplace." /> : null}
        <View style={{ gap: 2 }}>{videos.map(mediaRow)}</View>
        {canManage ? (
          <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
            <Input label="Video title" value={videoTitle} onChangeText={setVideoTitle} placeholder="A day at Acme" />
            <Input
              label="YouTube or Vimeo link"
              value={videoUrl}
              onChangeText={setVideoUrl}
              autoCapitalize="none"
              keyboardType="url"
              placeholder="https://youtube.com/watch?v=…"
            />
            <Button label="Add video" icon="add" variant="secondary" loading={busy} onPress={addVideo} />
          </View>
        ) : null}
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
