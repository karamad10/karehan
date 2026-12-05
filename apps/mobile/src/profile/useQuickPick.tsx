import { useState } from "react";
import { Alert } from "react-native";
import { SearchSelectModal, type SearchSelectOption } from "../ui/SearchSelectModal";
import { useI18n } from "../i18n/useI18n";
import { errorText } from "../lib/userError";

type Pick = {
  title: string;
  options: readonly SearchSelectOption[];
  selected?: string | null;
  save: (value: string) => PromiseLike<{ error: unknown } | void>;
};

/**
 * Edit a single fact in place: a row on the profile opens a searchable list
 * and the choice is saved the moment it is made, with no edit screen and no
 * Save button. Returns `open(pick)` and the sheet to render once on the screen.
 */
export function useQuickPick(onSaved: () => void) {
  const { t } = useI18n();
  const [pick, setPick] = useState<Pick | null>(null);
  const sheet = (
    <SearchSelectModal
      visible={!!pick}
      onClose={() => setPick(null)}
      title={pick?.title ?? ""}
      options={pick?.options ?? []}
      selected={pick?.selected ? [pick.selected] : []}
      onSelect={async (value) => {
        const current = pick;
        setPick(null);
        if (!current || value === undefined) return;
        const result = await current.save(value);
        if (result && result.error) {
          Alert.alert(t("Couldn't save"), errorText(result.error, t));
          return;
        }
        onSaved();
      }}
    />
  );
  return { open: setPick, sheet };
}
