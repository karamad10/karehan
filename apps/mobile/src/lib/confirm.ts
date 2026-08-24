import { Alert } from "react-native";

// Standard destructive-delete confirmation (audit #5). Callers pass their i18n
// `t` so the copy is localized.
export function confirmDelete(t: (k: string) => string, onConfirm: () => void) {
  Alert.alert(t("Delete this entry?"), t("This can't be undone."), [
    { text: t("Cancel"), style: "cancel" },
    { text: t("Delete"), style: "destructive", onPress: onConfirm },
  ]);
}
