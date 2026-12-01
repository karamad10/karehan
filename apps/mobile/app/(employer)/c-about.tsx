import { useEffect, useState } from "react";
import { useRouter } from "expo-router";
import { Screen, Display, Input, Button } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useEmployerProfile } from "../../src/profile/useEmployerProfile";

export default function CompanyAbout() {
  const router = useRouter();
  const { uid, data, invalidate } = useEmployerProfile();
  const [description, setDescription] = useState(data?.description ?? "");
  const [saving, setSaving] = useState(false);
  // The profile may still be loading on mount; fill the field once it lands
  // (unless the user has started typing), so Save never writes a blank over it.
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    if (!touched && data) setDescription(data.description ?? "");
  }, [data, touched]);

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
    <Screen scroll>
      <Display style={{ fontSize: 22 }}>About the company</Display>
      <Input label="Description" value={description} onChangeText={(v) => { setTouched(true); setDescription(v); }} />
      <Button label="Save" loading={saving} disabled={!data} onPress={save} />
    </Screen>
  );
}
