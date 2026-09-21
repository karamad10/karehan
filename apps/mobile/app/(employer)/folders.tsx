import { useState } from "react";
import { Alert, Pressable, RefreshControl, View } from "react-native";
import {
  Avatar, Button, EmptyState, ErrorState, Icon, Input, KeyboardFormScrollView, PageTitle, SectionCard, SkeletonList, Text,
} from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useOrganization } from "../../src/employer/useOrganization";
import { useCvFolders, useCvFolderItems, useCandidateSearches } from "../../src/employer/useTalentSearch";

/**
 * CV Folders and Saved Searches (spec Section 1).
 *
 * The spec places both "behind the Search Now CTA as filter tabs"; on a phone
 * they are their own screen reachable from Talent Search, because a tab strip
 * with a candidate list under it leaves no room for either.
 *
 * Both are organization-scoped: a colleague's shortlist is the team's shortlist.
 */
export default function Folders() {
  const t = useTheme();
  const i18n = useI18n();
  const { allows } = useOrganization();
  const folders = useCvFolders();
  const searches = useCandidateSearches();

  const [name, setName] = useState("");
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const items = useCvFolderItems(openFolder ?? undefined);

  const canManage = allows("candidates.search");

  if (folders.isLoading) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.spacing.md }}><SkeletonList count={3} /></View>;
  if (folders.isError) return <View style={{ flex: 1, backgroundColor: t.color.paper, padding: t.spacing.md }}><ErrorState onRetry={folders.refetch} /></View>;

  const onCreate = async () => {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await folders.createFolder(name);
      setName("");
    } catch (e: any) {
      Alert.alert(i18n.t("Couldn't create the folder"), e?.message ?? i18n.t("Please try again."));
    } finally { setBusy(false); }
  };

  const confirmDeleteFolder = (id: string, folderName: string) =>
    Alert.alert(
      i18n.t("Delete this folder?"),
      `${folderName} — ${i18n.t("the candidates themselves aren't affected.")}`,
      [
        { text: i18n.t("Cancel"), style: "cancel" },
        {
          text: i18n.t("Delete"),
          style: "destructive",
          onPress: () => {
            if (openFolder === id) setOpenFolder(null);
            folders.removeFolder(id).catch(() =>
              Alert.alert(i18n.t("Couldn't delete the folder"), i18n.t("Please try again.")));
          },
        },
      ],
    );

  return (
    <KeyboardFormScrollView
      style={{ backgroundColor: t.color.paper }}
      contentContainerStyle={{ padding: t.spacing.md, gap: t.spacing.md }}
      refreshControl={
        <RefreshControl
          tintColor={t.color.primary}
          refreshing={folders.isRefetching || searches.isRefetching}
          onRefresh={() => { folders.refetch(); searches.refetch(); }}
        />
      }
    >
      <PageTitle title="CV folders" eyebrow="Find" />

      <SectionCard label={`Folders · ${folders.folders.length}`} icon="folder">
        {folders.folders.length === 0 ? (
          <EmptyState icon="folder" title="No folders yet" body="Group shortlisted candidates so your team can find them again." />
        ) : null}
        <View style={{ gap: 2 }}>
          {folders.folders.map((f) => {
            const open = openFolder === f.id;
            return (
              <View key={f.id}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  onPress={() => setOpenFolder(open ? null : f.id)}
                  style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 10 }}
                >
                  <Icon name="folder" size={15} color={t.color.primary} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text raw numberOfLines={1} style={{ fontSize: t.font.size.body, color: t.color.ink, fontFamily: t.font.family.uiBold }}>
                      {f.name}
                    </Text>
                    <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                      {f.count} {f.count === 1 ? i18n.t("candidate") : i18n.t("candidates")}
                    </Text>
                  </View>
                  {canManage ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={i18n.t("Delete")}
                      onPress={() => confirmDeleteFolder(f.id, f.name)}
                    >
                      <Icon name="trash" size={15} color={t.color.danger} />
                    </Pressable>
                  ) : null}
                  <Icon name={open ? "chevronDown" : "chevronRight"} size={14} color={t.color.muted} />
                </Pressable>

                {open ? (
                  <View style={{ paddingBottom: t.spacing.sm, gap: 2 }}>
                    {(items.data ?? []).length === 0 ? (
                      <Text raw style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                        {i18n.t("Empty — add candidates from search results.")}
                      </Text>
                    ) : null}
                    {(items.data ?? []).map((c) => (
                      <View
                        key={c.seeker_id}
                        style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 9, paddingVertical: 6 }}
                      >
                        <Avatar uri={c.avatar_url} monogram={(c.name?.[0] ?? "•").toUpperCase()} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text raw numberOfLines={1} style={{ fontSize: t.font.size.meta, color: t.color.ink }}>
                            {c.name ?? i18n.t("Candidate")}
                          </Text>
                          {c.headline ? (
                            <Text raw numberOfLines={1} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                              {c.headline}
                            </Text>
                          ) : null}
                        </View>
                        {canManage ? (
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={i18n.t("Remove")}
                            onPress={() => folders.removeCandidate(f.id, c.seeker_id).catch(() =>
                              Alert.alert(i18n.t("Couldn't remove them"), i18n.t("Please try again.")))}
                          >
                            <Icon name="close" size={14} color={t.color.danger} />
                          </Pressable>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>

        {canManage ? (
          <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
            <Input label="New folder" value={name} onChangeText={setName} placeholder="Shortlist — Senior Accountant" />
            <Button label="Create folder" icon="add" variant="secondary" loading={busy} onPress={onCreate} />
          </View>
        ) : null}
      </SectionCard>

      <SectionCard label={`Saved searches · ${searches.searches.length}`} icon="search">
        {searches.searches.length === 0 ? (
          <EmptyState icon="search" title="No saved searches" body="Save a candidate search to run it again without rebuilding the filters." />
        ) : null}
        <View style={{ gap: 2 }}>
          {searches.searches.map((s) => (
            <View
              key={s.id}
              style={{ flexDirection: i18n.isRTL ? "row-reverse" : "row", alignItems: "center", gap: 10, paddingVertical: 9 }}
            >
              <Icon name="search" size={14} color={t.color.muted} />
              <Text raw numberOfLines={1} style={{ flex: 1, fontSize: t.font.size.meta, color: t.color.ink }}>
                {s.label}
              </Text>
              {canManage ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={i18n.t("Delete")}
                  onPress={() => searches.remove(s.id).catch(() =>
                    Alert.alert(i18n.t("Couldn't delete the search"), i18n.t("Please try again.")))}
                >
                  <Icon name="trash" size={14} color={t.color.danger} />
                </Pressable>
              ) : null}
            </View>
          ))}
        </View>
      </SectionCard>
    </KeyboardFormScrollView>
  );
}
