import { useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, Display, Text, Input, Button, CvUploadField } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useApply } from "../../src/applications/useApply";
import { useCvUpload } from "../../src/profile/useCvUpload";

export default function Apply() {
  const t = useTheme();
  const router = useRouter();
  const { t: tr } = useI18n();
  const { jobId, title, src } = useLocalSearchParams<{ jobId: string; title?: string; src?: string }>();
  const { apply } = useApply();
  const cvUpload = useCvUpload();
  const [cover, setCover] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>();
  const hasCv = cvUpload.hasCv;

  const onSubmit = async () => {
    setSubmitting(true);
    const { error: e } = await apply(jobId, cover, src === "email" ? "email" : null);
    setSubmitting(false);
    if (e) setError(e);
    else router.back();
  };

  return (
    <Screen scroll>
      <Display style={{ fontSize: t.font.size.display }}>Apply</Display>
      <Text raw style={{ color: t.color.muted }}>
        {title
          ? tr(hasCv ? "for {title} — using your profile + CV" : "for {title} — using your profile", { title })
          : tr(hasCv ? "Using your profile + CV" : "Using your profile")}
      </Text>

      {/* Inline CV attach — shared uploader with real progress + 4 states (#7) */}
      <CvUploadField cv={cvUpload} attachedNote="Included with this application." />

      <Input label="Cover letter (optional)" value={cover} onChangeText={setCover} multiline maxLength={2000} />
      {error ? <Text raw style={{ color: t.color.danger }}>{tr(error)}</Text> : null}
      {/* Block submission while a CV upload is in flight (#7). */}
      <Button label="Submit application" loading={submitting} disabled={cvUpload.isUploading} onPress={onSubmit} />
    </Screen>
  );
}
