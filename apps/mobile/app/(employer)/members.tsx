import { useState } from "react";
import { Alert, Pressable, RefreshControl, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ORG_ROLES, assignableRoles, roleLabel, roleDescription, isJobScoped, planLabel, type OrgRole,
} from "@talentsouq/shared";
import {
  Avatar, Button, EmptyState, ErrorState, Icon, Input, KeyboardFormScrollView, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useOrganization, useOrgMembers, type OrgMember } from "../../src/employer/useOrganization";
import { useSubscription } from "../../src/billing/useSubscription";

/**
 * Users & Permissions (spec Section 9).
 *
 * Every control here is also enforced by RLS. Hiding a row from a recruiter is
 * a courtesy; the database refuses the write regardless.
 */
export default function Members() {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();
  const { role, allows } = useOrganization();
  const { plan, seats, upgradesTo } = useSubscription();
  const {
    members, invites, isLoading, isError, isRefetching, refetch,
    invite, revokeInvite, setRole, removeMember,
  } = useOrgMembers();

  const [email, setEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<OrgRole>("recruiter");
  const [sending, setSending] = useState(false);

  const canManage = allows("org.manage_members");
  const grantable = assignableRoles(role);
  const seatsLeft = Math.max(0, seats - members.length);

  if (isLoading) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.spacing.md }}><SkeletonList count={3} /></View>;
  if (isError) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.spacing.md }}><ErrorState onRetry={refetch} /></View>;

  const onInvite = async () => {
    const trimmed = email.trim();
    if (!trimmed.includes("@")) {
      Alert.alert(i18n.t("Check the email address"), i18n.t("Enter a valid email address."));
      return;
    }
    // The seat cap is enforced when a member row is created — i.e. when the
    // invitee ACCEPTS. Without this check the invitation sends happily and
    // fails for the other person days later, with no way for them to
    // understand why. Pending invitations count, since each one will claim a
    // seat on acceptance. The database is still the authority.
    if (members.length + invites.length >= seats) {
      Alert.alert(
        i18n.t("No seats left"),
        i18n.t("Every seat on your plan is taken or reserved by a pending invitation. Free one up or move to a plan with more seats."),
      );
      return;
    }
    setSending(true);
    try {
      await invite(trimmed, inviteRole);
      setEmail("");
      Alert.alert(i18n.t("Invitation sent"), i18n.t("They'll get access once they accept."));
    } catch (e: any) {
      const duplicate = e?.code === "23505";
      Alert.alert(
        i18n.t("Couldn't send the invitation"),
        duplicate ? i18n.t("There's already a pending invitation for that address.") : (e?.message ?? i18n.t("Please try again.")),
      );
    } finally {
      setSending(false);
    }
  };

  const changeRole = (m: OrgMember) => {
    if (!canManage) return;
    Alert.alert(
      i18n.t("Change role"),
      m.full_name ?? m.email ?? i18n.t("This member"),
      [
        ...grantable.map((r) => ({
          text: i18n.t(roleLabel(r)),
          onPress: () => {
            setRole(m.user_id, r).catch((e: any) =>
              Alert.alert(i18n.t("Couldn't change the role"), e?.message ?? i18n.t("Please try again.")));
          },
        })),
        { text: i18n.t("Cancel"), style: "cancel" as const },
      ],
    );
  };

  const confirmRemove = (m: OrgMember) => {
    Alert.alert(
      i18n.t("Remove from the team?"),
      i18n.t("They'll lose access to this company's jobs and applicants."),
      [
        { text: i18n.t("Cancel"), style: "cancel" },
        {
          text: i18n.t("Remove"),
          style: "destructive",
          onPress: () => {
            removeMember(m.user_id).catch((e: any) =>
              Alert.alert(i18n.t("Couldn't remove them"), e?.message ?? i18n.t("Please try again.")));
          },
        },
      ],
    );
  };

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
      refreshControl={<RefreshControl tintColor={t.color.primary} refreshing={isRefetching} onRefresh={refetch} />}
    >
      <PageTitle title="Users & permissions" eyebrow="Account" />

      {/* Seats are capped by tier and enforced by a database trigger, so
          without this the cap only ever shows up as a failed invite. Stating
          it up front turns a rejection into a plan decision. */}
      <SectionCard label="Seats" icon="premium">
        <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", justifyContent: "space-between", alignItems: "center" }}>
          <Text raw style={{ color: t.color.ink, fontFamily: t.font.family.uiBold }}>
            {`${members.length} / ${seats}`}
          </Text>
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {seatsLeft > 0
              ? `${seatsLeft} ${seatsLeft === 1 ? "seat" : "seats"} left on ${planLabel(plan)}`
              : `Every seat on ${planLabel(plan)} is in use`}
          </Text>
        </View>
        {seatsLeft <= 0 && upgradesTo.length ? (
          <Button
            label="See plans"
            variant="secondary"
            size="sm"
            onPress={() => router.push("/(employer)/billing")}
          />
        ) : null}
      </SectionCard>

      <SectionCard label={`Team · ${members.length}`} icon="people">
        {members.length === 0 ? <EmptyState icon="people" title="No team members yet" body="Invite a colleague to share the hiring workload." /> : null}
        <View style={{ gap: 2 }}>
          {members.map((m) => (
            <View
              key={m.user_id}
              style={{
                flexDirection: i18n.isRTL ? "row-reverse" : "row",
                alignItems: "center", gap: 10, paddingVertical: 9,
              }}
            >
              <Avatar uri={m.avatar_url} monogram={(m.full_name?.[0] ?? m.email?.[0] ?? "•").toUpperCase()} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                  {m.full_name ?? m.email ?? i18n.t("Member")}
                </Text>
                <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                  {i18n.t(roleLabel(m.role))}
                  {isJobScoped(m.role) ? ` · ${i18n.t("assigned jobs only")}` : ""}
                </Text>
              </View>
              {canManage ? (
                <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", gap: 12 }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Change role")} onPress={() => changeRole(m)}>
                    <Icon name="edit" size={15} color={t.color.primary} />
                  </Pressable>
                  <Pressable accessibilityRole="button" accessibilityLabel={i18n.t("Remove")} onPress={() => confirmRemove(m)}>
                    <Icon name="trash" size={15} color={t.color.danger} />
                  </Pressable>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </SectionCard>

      {canManage ? (
        <SectionCard label="Invite a colleague" icon="add">
          <View style={{ gap: t.spacing.sm }}>
            <Input
              label="Email address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              placeholder="colleague@company.com"
            />
            <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>{i18n.t("Role")}</Text>
            <View style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", flexWrap: "wrap", gap: 7 }}>
              {grantable.map((r) => {
                const selected = inviteRole === r;
                return (
                  <Pressable
                    key={r}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setInviteRole(r)}
                    style={{
                      paddingVertical: 6, paddingHorizontal: 12,
                      borderRadius: t.radius.pill, borderWidth: 1,
                      borderColor: selected ? t.color.primary : t.color.line,
                      backgroundColor: selected ? t.color.primaryTint : "transparent",
                    }}
                  >
                    <Text raw style={{ fontSize: t.font.size.meta, color: selected ? t.color.primaryDeep : t.color.muted }}>
                      {i18n.t(roleLabel(r))}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
              {i18n.t(roleDescription(inviteRole))}
            </Text>
            <Button label="Send invitation" icon="send" loading={sending} onPress={onInvite} />
          </View>
        </SectionCard>
      ) : null}

      {canManage && invites.length ? (
        <SectionCard label={`Pending invitations · ${invites.length}`} icon="clock">
          <View style={{ gap: 2 }}>
            {invites.map((inv) => (
              <View
                key={inv.id}
                style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 8 }}
              >
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, color: t.color.ink }}>{inv.email}</Text>
                  <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                    {i18n.t(roleLabel(inv.role))} · {i18n.t("expires")} {new Date(inv.expires_at).toLocaleDateString()}
                  </Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t("Revoke")}
                  onPress={() => revokeInvite(inv.id).catch(() => Alert.alert(i18n.t("Couldn't revoke the invitation"), i18n.t("Please try again.")))}
                >
                  <Icon name="close" size={15} color={t.color.danger} />
                </Pressable>
              </View>
            ))}
          </View>
        </SectionCard>
      ) : null}

      <SectionCard label="What each role can do" icon="shield">
        <View style={{ gap: 10 }}>
          {ORG_ROLES.map((r) => (
            <View key={r}>
              <Text raw style={{ fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                {i18n.t(roleLabel(r))}
              </Text>
              <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                {i18n.t(roleDescription(r))}
              </Text>
            </View>
          ))}
        </View>
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
