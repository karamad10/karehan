import { useState } from "react";
import { View, Alert } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Screen, Display, Text, Input, Button, Icon } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { useApply } from "../../src/applications/useApply";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { supabase } from "../../src/lib/supabase";
import { uploadCv } from "../../src/profile/storage";

export default function Apply() {
  const t = useTheme();
  const router = useRouter();
  const { t: tr } = useI18n();
  const { jobId, title } = useLocalSearchParams<{ jobId: string; title?: string }>();
  const { apply } = useApply();
  const { uid, data, invalidate } = useSeekerProfile();
  const [cover, setCover] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadingCv, setUploadingCv] = useState(false);
  const [error, setError] = useState<string>();
  const hasCv = !!data?.seeker?.cv_url;

  const attachCv = async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (r.canceled || !uid) return;
    const file = r.assets[0];
    if ((file.size ?? 0) > 5 * 1024 * 1024) {
      Alert.alert(tr("File too large"), tr("CV must be 5 MB or smaller."));
      return;
    }
    setUploadingCv(true);
    try {
      const path = await uploadCv(uid, file.uri);
      const { error: upErr } = await supabase.from("job_seeker_profiles").update({ cv_url: path }).eq("profile_id", uid);
      if (upErr) throw upErr;
      invalidate();
    } catch (e: any) {
      Alert.alert(tr("Couldn't upload the CV"), e?.message ?? tr("Please try again."));
    } finally {
      setUploadingCv(false);
    }
  };

  const onSubmit = async () => {
    setSubmitting(true);
    const { error: e } = await apply(jobId, cover);
    setSubmitting(false);
    if (e) setError(e);
    else router.back();
  };

  return (
    <Screen scroll>
      <Display style={{ fontSize: t.font.size.display }}>Apply</Display>
      <Text style={{ color: t.color.muted }}>
        {title ? `for ${title}` : ""} — {tr("using your profile")}{hasCv ? ` + ${tr("CV")}` : ""}.
      </Text>

      {/* Inline CV attach */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          backgroundColor: hasCv ? t.color.successTint : t.color.surface2,
          borderWidth: 1,
          borderColor: hasCv ? t.color.success : t.color.line,
          borderRadius: t.radius.lg,
          padding: t.spacing.md,
        }}
      >
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 13,
            backgroundColor: hasCv ? t.color.success : t.color.primaryTint,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name={hasCv ? "verified" : "doc"} size={20} color={hasCv ? t.color.onPrimary : t.color.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {hasCv ? tr("CV attached") : tr("Attach your CV")}
          </Text>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {hasCv ? tr("Included with this application.") : tr("PDF, up to 5 MB. Optional but recommended.")}
          </Text>
        </View>
        <Button
          label={hasCv ? "Replace" : "Upload CV"}
          variant="secondary"
          size="sm"
          loading={uploadingCv}
          onPress={attachCv}
        />
      </View>

      <Input label="Cover letter (optional)" value={cover} onChangeText={setCover} multiline maxLength={2000} />
      {error ? <Text raw style={{ color: t.color.danger }}>{error}</Text> : null}
      <Button label="Submit application" loading={submitting} onPress={onSubmit} />
    </Screen>
  );
}
