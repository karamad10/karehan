import { useState } from "react";
import { Alert } from "react-native";
import { useRouter } from "expo-router";
import { FormLayout, FormSection, Input, SaveBar } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";
import { useI18n } from "../../src/i18n/useI18n";
import { errorText } from "../../src/lib/userError";

export default function CompanyAbout() {
  const router = useRouter();
  const { t } = useI18n();
  const { uid, data, invalidate } = useEmployerProfile();
  const saved = data?.description ?? "";
  const [description, setDescription] = useState<string | null>(null);
  // The profile may still be loading on mount; show the saved text until the
  // user types, so Save never writes a blank over it.
  const value = description ?? saved;
  const dirty = description !== null && description !== saved;

  const save = async () => {
    if (!uid) return false;
    const { error } = await supabase.from("employer_profiles").update({ description: value }).eq("profile_id", uid);
    if (error) { Alert.alert(t("Couldn't save"), errorText(error, t)); return false; }
    invalidate();
    return true;
  };

  return (
    <FormLayout
      title="About the company"
      hint="A few sentences candidates read first: what you do, who for, and what it is like to work with you."
      footer={<SaveBar dirty={dirty} onSave={save} onDone={() => router.back()} />}
    >
      <FormSection>
        <Input label="Description" value={value} onChangeText={setDescription} multiline maxLength={2000} />
      </FormSection>
    </FormLayout>
  );
}
