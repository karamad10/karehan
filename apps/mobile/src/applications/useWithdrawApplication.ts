import { Alert } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { useAuth } from "../auth/useAuth";
import { useI18n } from "../i18n/useI18n";

// Withdrawing a submitted application. The DELETE itself is one line — the value
// here is doing the three things the raw handler skipped: a destructive-action
// confirmation, an in-flight state, and an error path with retry. It also
// invalidates BOTH application caches: the list (`my-applications`) AND the
// per-job lookup (`application-for-job`) that drives the job-detail button —
// missing the latter was why job-detail still showed "Withdraw" after a
// successful delete (the row was gone server-side, the cache was stale).
export function useWithdrawApplication() {
  const { userId } = useAuth();
  const uid = userId ?? undefined;
  const qc = useQueryClient();
  const { t } = useI18n();

  const mutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("applications").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-applications", uid] });
      qc.invalidateQueries({ queryKey: ["application-for-job", uid] });
    },
  });

  function run(id: string) {
    mutation.mutate(id, {
      onError: () => {
        Alert.alert(t("Couldn't withdraw"), t("Please try again."), [
          { text: t("Cancel"), style: "cancel" },
          { text: t("Retry"), onPress: () => run(id) },
        ]);
      },
    });
  }

  // Entry point for the UI: confirm first (withdrawal is irreversible), then run.
  function confirmWithdraw(id: string) {
    Alert.alert(
      t("Withdraw your application?"),
      t("This can't be undone. You'll need to apply again if you change your mind."),
      [
        { text: t("Cancel"), style: "cancel" },
        { text: t("Withdraw"), style: "destructive", onPress: () => run(id) },
      ],
    );
  }

  return {
    confirmWithdraw,
    // The id currently being withdrawn, so a list can show a spinner on just
    // that one card rather than all of them.
    pendingId: mutation.isPending ? (mutation.variables as string) : null,
  };
}
