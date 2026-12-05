import { View } from "react-native";
import { useRouter } from "expo-router";
import { APPLICATION_STATUSES, type ApplicationStatus } from "@talentsouq/shared";
import { Button, SectionCard, SkeletonList, StatTile, StatTileRow, StatusPill, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { useMyApplications } from "../applications/useMyApplications";
import { useMyInvites } from "../invites/useMyInvites";
import { useCvMatchEnabled } from "../lib/useAppSettings";
import { useSeekerProfile } from "../profile/useSeekerProfile";

/**
 * The seeker home surface.
 *
 * Replaces the brand-filled identity hero, which spent its whole height on a
 * 96pt monogram, the user's own name and a greeting — none of which is
 * information the person opening the app needs about themselves. It also looked
 * nothing like the rest of the app, which is built from bordered SectionCards.
 *
 * Same numbers as before (applications, in progress, invitations), plus the
 * per-status breakdown the home screen used to carry, in the app's own
 * vocabulary and mirroring <EmployerDashboard> section for section.
 */
export function SeekerDashboard() {
  const t = useTheme();
  const { isRTL } = useI18n();
  const router = useRouter();
  const applications = useMyApplications();
  const invites = useMyInvites();
  const cvMatch = useCvMatchEnabled();
  const hasCv = !!useSeekerProfile().data?.seeker?.cv_url;

  if (applications.isLoading) return <SkeletonList count={2} />;

  const rows: { status: ApplicationStatus }[] = applications.data ?? [];
  const total = rows.length;
  const active = rows.filter((a) => a.status !== "rejected" && a.status !== "hired").length;

  const byStatus = APPLICATION_STATUSES
    .map((status) => ({ status, count: rows.filter((a) => a.status === status).length }))
    .filter((s) => s.count > 0);

  const openApplications = () => router.push("/(seeker)/applications");

  return (
    <>
      <SectionCard accentIcon label="Your applications" icon="clipboard" action="View all" onAction={openApplications}>
        <StatTileRow>
          <StatTile label="Applications" value={total} icon="clipboard" onPress={openApplications} />
          <StatTile label="In progress" value={active} icon="clock" tone="primary" onPress={openApplications} />
          <StatTile
            label="Invitations"
            value={invites.pendingCount}
            icon="message"
            tone="accent"
            onPress={() => router.push("/(seeker)/invites")}
          />
        </StatTileRow>
        {byStatus.length ? (
          <View style={{ flexDirection: isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: t.spacing.sm }}>
            {byStatus.map(({ status, count }) => (
              <StatusPill key={status} status={status} count={count} />
            ))}
          </View>
        ) : (
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, lineHeight: t.font.line.meta }}>
            {"You haven't applied to anything yet."}
          </Text>
        )}
      </SectionCard>

      <SectionCard accentIcon label="Find your next role" icon="search">
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
          Browse openings across the Gulf and Syria, or pick up where you left off.
        </Text>
        <Button label="Browse jobs" icon="search" onPress={() => router.push("/(seeker)/jobs")} />
        {/* The Jobs tab's Saved view, not a screen of its own. There used to be a
            second, near-identical /saved route behind this button: no page title,
            no saved-count, its own copy of the list. Landing there from Home and
            landing there from the Jobs tab showed two different screens. */}
        <Button
          label="Saved jobs"
          icon="bookmark"
          variant="secondary"
          onPress={() => router.push({ pathname: "/(seeker)/jobs", params: { view: "saved" } })}
        />
      </SectionCard>

      {cvMatch ? (
        <SectionCard accentIcon label="Match my CV" icon="ai">
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
            {hasCv
              ? "See the jobs that fit your CV, best first, with the reason for each."
              : "Upload your CV and see the jobs that fit it, best first, with the reason for each."}
          </Text>
          <Button label="Match my CV" icon="ai" onPress={() => router.push("/(seeker)/cv-match")} />
        </SectionCard>
      ) : null}
    </>
  );
}
