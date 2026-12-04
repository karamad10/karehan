import { useRouter } from "expo-router";
import { Button, FormNotice, PageTitle, Screen, SkeletonList, Text } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { CvPreview, CV_SECTION_ROUTE } from "../../src/profile/CvPreview";
import { pendingSections } from "@talentsouq/shared";

/**
 * The complete CV before it is saved: every section as an employer will read
 * it, an Edit link on each, and Save to confirm. Reached from Profile and
 * after filling the profile from a CV.
 */
export default function CvPreviewScreen() {
  const t = useTheme();
  const { t: tr } = useI18n();
  const router = useRouter();
  const { data, isLoading } = useSeekerProfile();

  if (isLoading || !data) return <Screen><SkeletonList count={4} /></Screen>;

  const pending = pendingSections({
    hasPhoto: !!data.base?.avatar_url,
    hasHeadline: !!data.seeker?.headline,
    hasBio: !!data.seeker?.bio,
    experienceCount: data.experience.length,
    educationCount: data.education.length,
    skillCount: data.skills.length,
    hasCv: !!data.seeker?.cv_url,
  });

  return (
    <Screen scroll>
      <PageTitle title="Your CV" eyebrow="Preview" />
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
        This is how employers see your profile. Tap Edit on any section to change it.
      </Text>
      {pending.length ? (
        <FormNotice
          tone="info"
          title="A few things are still missing"
          message={pending.map((p) => tr(p.label)).join(" · ")}
        />
      ) : null}
      <CvPreview data={data} onEdit={(section) => router.push(CV_SECTION_ROUTE[section] as never)} />
      <Button label="Save CV" icon="check" onPress={() => router.replace("/(seeker)/profile")} />
    </Screen>
  );
}
