import { useState } from "react";
import { useRouter } from "expo-router";
import { Screen, Display, Input, Button } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

export default function CompanyAbout() {
  const router = useRouter();
  const { uid, data, invalidate } = useEmployerProfile();
  const [description, setDescription] = useState((data as any)?.description ?? "");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!uid) return;
    setSaving(true);
    await supabase
      .from("employer_profiles")
      .update({ description })
      .eq("profile_id", uid);
    invalidate();
    router.back();
  };

  return (
    <Screen>
      <Display style={{ fontSize: 22 }}>About the company</Display>
      <Input label="Description" value={description} onChangeText={setDescription} />
      <Button label="Save" accent="employer" loading={saving} onPress={save} />
    </Screen>
  );
}
