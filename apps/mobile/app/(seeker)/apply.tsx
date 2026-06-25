import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, Display, Text, Input, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useApply } from "../../src/applications/useApply";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
export default function Apply() {
  const t = useTheme(); const router = useRouter();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { apply } = useApply();
  const { data } = useSeekerProfile();
  const [cover, setCover] = useState(""); const [submitting, setSubmitting] = useState(false); const [error, setError] = useState<string>();
  const hasCv = !!data?.seeker?.cv_url;
  const onSubmit = async () => {
    setSubmitting(true); const { error } = await apply(jobId, cover); setSubmitting(false);
    if (error) setError(error); else router.back();
  };
  return (
    <Screen scroll>
      <Display style={{ fontSize: t.font.size.display }}>Apply</Display>
      <Text style={{ color: t.color.muted }}>{title ? `for ${title}` : ""} — using your profile{hasCv ? " + CV" : ""}.</Text>
      {!hasCv ? <Text style={{ color: t.color.accent, fontSize: t.font.size.meta }}>Add a CV in your profile to strengthen your application (optional).</Text> : null}
      <Input label="Cover letter (optional)" value={cover} onChangeText={setCover} multiline maxLength={2000} />
      {error ? <Text raw style={{ color: t.color.danger }}>{error}</Text> : null}
      <Button label="Submit application" loading={submitting} onPress={onSubmit} />
    </Screen>
  );
}
