import { useState } from "react";
import { Alert, Pressable } from "react-native";
import { Icon } from "../ui/Icon";
import { Sheet, type SheetAction } from "../ui/Sheet";
import { Text } from "../ui/Text";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { errorText } from "../lib/userError";
import { useSafety } from "./useSafety";
import { REPORT_REASONS, type ReportTarget } from "./reasons";

/** What the report is about, as the menu names it. Translation keys. */
const TARGET_LABEL: Record<ReportTarget, string> = {
  post: "Report post",
  message: "Report message",
  thread: "Report conversation",
  profile: "Report profile",
  job: "Report job",
};

/**
 * Report and block, from one menu (App Store guideline 1.2).
 *
 * Every place someone else's content shows up gets one: posts, profiles,
 * conversations and jobs. `variant="icon"` is a ⋯ button for tight rows;
 * `variant="link"` is a labelled row, so the option is plain to see.
 * `user` is the person behind the content; omit it where blocking makes no
 * sense (there is always someone to block today, but jobs from a company
 * without a person attached may appear later).
 */
export function SafetyMenu({
  target,
  user,
  variant = "icon",
  onBlocked,
}: {
  target: { type: ReportTarget; id: string };
  user?: { id: string; name?: string | null };
  variant?: "icon" | "link";
  /** After a block: e.g. leave a conversation or profile that is now hidden. */
  onBlocked?: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const { report, block, unblock, isBlocked } = useSafety();
  const [menu, setMenu] = useState(false);
  const [reasons, setReasons] = useState(false);

  const name = user?.name?.trim() || i18n.t("this user");
  const blocked = isBlocked(user?.id);

  const confirmBlock = () => {
    if (!user) return;
    Alert.alert(
      i18n.t("Block {name}?", { name }),
      i18n.t(
        "They won't be able to message you, and you won't see their posts or conversations. You can unblock them in your profile under Blocked users.",
      ),
      [
        { text: i18n.t("Cancel"), style: "cancel" },
        {
          text: i18n.t("Block"),
          style: "destructive",
          onPress: () =>
            block.mutate(user.id, {
              onSuccess: () => {
                Alert.alert(i18n.t("Blocked"), i18n.t("You won't see {name} anymore.", { name }));
                onBlocked?.();
              },
              onError: (e) => Alert.alert(i18n.t("Couldn't block"), errorText(e, i18n.t)),
            }),
        },
      ],
    );
  };

  const sendReport = (reason: (typeof REPORT_REASONS)[number]["reason"]) =>
    report.mutate(
      { type: target.type, id: target.id, reason },
      {
        onSuccess: () => {
          const buttons: { text: string; style?: "destructive" | "cancel"; onPress?: () => void }[] = [
            { text: i18n.t("Done"), style: "cancel" },
          ];
          if (user && !blocked) buttons.unshift({ text: i18n.t("Block {name}", { name }), style: "destructive", onPress: confirmBlock });
          Alert.alert(
            i18n.t("Thanks for reporting"),
            i18n.t("Our team reviews every report within 24 hours and removes content that breaks our rules."),
            buttons,
          );
        },
        onError: (e) => Alert.alert(i18n.t("Couldn't send the report"), errorText(e, i18n.t)),
      },
    );

  const actions: SheetAction[] = [
    { label: i18n.t(TARGET_LABEL[target.type]), icon: "flag", onPress: () => setReasons(true) },
  ];
  if (user) {
    actions.push(
      blocked
        ? {
            label: i18n.t("Unblock {name}", { name }),
            icon: "block",
            onPress: () =>
              unblock.mutate(user.id, { onError: (e) => Alert.alert(i18n.t("Couldn't unblock"), errorText(e, i18n.t)) }),
          }
        : { label: i18n.t("Block {name}", { name }), icon: "block", destructive: true, onPress: confirmBlock },
    );
  }

  const row = i18n.isRTL ? "row-reverse" : "row";
  return (
    <>
      {variant === "icon" ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={i18n.t("Report or block")}
          hitSlop={8}
          onPress={() => setMenu(true)}
          style={({ pressed }) => ({
            width: 36,
            height: 36,
            borderRadius: 18,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: pressed ? t.color.surface2 : "transparent",
          })}
        >
          <Icon name="more" size={t.icon.md} color={t.color.muted} />
        </Pressable>
      ) : (
        <Pressable
          accessibilityRole="button"
          onPress={() => setMenu(true)}
          style={({ pressed }) => ({
            flexDirection: row,
            alignItems: "center",
            justifyContent: "center",
            gap: t.spacing.xs,
            minHeight: 44,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="flag" size={t.icon.sm} color={t.color.muted} />
          <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, fontFamily: t.font.family.uiBold }}>
            Report or block
          </Text>
        </Pressable>
      )}
      <Sheet visible={menu} onClose={() => setMenu(false)} actions={actions} />
      <Sheet
        visible={reasons}
        onClose={() => setReasons(false)}
        title={i18n.t("Why are you reporting this?")}
        actions={REPORT_REASONS.map((r) => ({ label: i18n.t(r.label), onPress: () => sendReport(r.reason) }))}
      />
    </>
  );
}
