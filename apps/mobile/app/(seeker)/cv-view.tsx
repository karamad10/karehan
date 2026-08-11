import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import Pdf from "react-native-pdf";
import { Screen, Text, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { signedCvUrl } from "../../src/profile/storage";

// The old viewer rendered <Pdf> with no loading/error handling, so a failed or
// slow load (the signed URL is short-lived) left react-native-pdf's default
// indicator stuck at 0.00% forever. Now: explicit loading, an error state with
// retry, and a fresh signed URL on each attempt.
export default function CvView() {
  const t = useTheme();
  const { uid, data } = useSeekerProfile();
  const cvPath = data?.seeker?.cv_url;
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // The signed URL is short-lived, so we mint a fresh one on mount and on each
  // retry (bumping `attempt`). State updates live inside the async callbacks.
  useEffect(() => {
    if (!uid || !cvPath) return;
    let active = true;
    signedCvUrl(uid)
      .then((signed) => { if (active) { setUrl(signed); setError(false); } })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [uid, cvPath, attempt]);

  const retry = () => {
    setUrl(undefined);
    setError(false);
    setAttempt((n) => n + 1);
  };

  if (!cvPath) {
    return <Screen><Text>No CV uploaded yet.</Text></Screen>;
  }

  if (error) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.md }}>
          <Text style={{ color: t.color.muted }}>{"Couldn't load the CV."}</Text>
          <Button label="Retry" onPress={retry} />
        </View>
      </Screen>
    );
  }

  if (!url) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.sm }}>
          <ActivityIndicator color={t.color.primary} />
          <Text style={{ color: t.color.muted }}>Loading CV…</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Pdf
      source={{ uri: url, cache: true }}
      onError={() => setError(true)}
      renderActivityIndicator={() => <ActivityIndicator color={t.color.primary} />}
      style={{ flex: 1 }}
    />
  );
}
