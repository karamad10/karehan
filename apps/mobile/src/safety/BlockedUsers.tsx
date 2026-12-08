import { Alert, View } from "react-native";
import { Avatar, Button, Display, EmptyState, Screen, SkeletonList, Text } from "../ui";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { errorText } from "../lib/userError";
import { useSafety } from "./useSafety";

/** Everyone you've blocked, each with Unblock. Reached from your profile. */
export function BlockedUsers() {
  const t = useTheme();
  const i18n = useI18n();
  const { blocked, unblock } = useSafety();
  const rows = blocked.data ?? [];

  return (
    <Screen scroll>
      <Display style={{ fontSize: t.font.size.display }}>Blocked users</Display>
      <Text style={{ color: t.color.muted }}>
        {"Blocked people can't message you, and you don't see their posts or conversations."}
      </Text>
      {blocked.isLoading ? <SkeletonList count={2} /> : null}
      {!blocked.isLoading && rows.length === 0 ? (
        <EmptyState icon="block" title="No one is blocked" body="You can block someone from their profile, a post or a conversation." />
      ) : null}
      {rows.map((u) => {
        const name = u.name?.trim() || i18n.t(u.role === "employer" ? "Employer" : "Job seeker");
        return (
          <View
            key={u.id}
            style={{
              flexDirection: i18n.isRTL ? "row-reverse" : "row",
              alignItems: "center",
              gap: t.spacing.ms,
              paddingVertical: t.spacing.sm,
              borderBottomWidth: 1,
              borderBottomColor: t.color.line,
            }}
          >
            <Avatar uri={u.avatarUrl} monogram={(name[0] ?? "•").toUpperCase()} size="md" />
            <Text raw numberOfLines={1} style={{ flex: 1, color: t.color.ink, fontFamily: t.font.family.uiBold }}>
              {name}
            </Text>
            <Button
              label="Unblock"
              variant="secondary"
              size="sm"
              loading={unblock.isPending && unblock.variables === u.id}
              onPress={() =>
                unblock.mutate(u.id, { onError: (e) => Alert.alert(i18n.t("Couldn't unblock"), errorText(e, i18n.t)) })
              }
            />
          </View>
        );
      })}
    </Screen>
  );
}
