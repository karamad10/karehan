import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import * as WebBrowser from "expo-web-browser";
import Pdf from "react-native-pdf";
import * as Sentry from "@sentry/react-native";
import { Screen, Text, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { deleteCvFile, downloadCv, signedCvUrl } from "../../src/profile/storage";

// The screen only says "Couldn't load the CV", so the reason goes to Sentry
// (KAREHAN-2 went unexplained for weeks). beforeSend removes the link's token.
function report(reason: unknown, step: "download" | "display") {
  const error = reason instanceof Error ? reason : new Error(String(reason));
  Sentry.captureException(error, { tags: { feature: "cv-view", step } });
}

// Explicit loading, an error state with retry, and a fresh signed URL on each
// attempt (it is short-lived). A PDF is downloaded to a temporary file first, see
// downloadCv.
export default function CvView() {
  const t = useTheme();
  const { uid, data } = useSeekerProfile();
  const cvPath = data?.seeker?.cv_url;
  const [url, setUrl] = useState<string>();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  // react-native-pdf renders PDFs and nothing else. A Word CV opens in the
  // system browser instead of failing with "Couldn't load the CV".
  const isPdf = (cvPath ?? "").toLowerCase().endsWith(".pdf");

  // `url` is a file on the phone for a PDF, a web address for anything else.
  // By path, not by uid: a CV can be a .doc or .docx now, so the extension is
  // only known from what was stored.
  useEffect(() => {
    if (!uid || !cvPath) return;
    let active = true;
    let file: string | undefined;
    (isPdf ? downloadCv(cvPath) : signedCvUrl(cvPath))
      .then((result) => {
        if (isPdf) file = result;
        if (active) { setUrl(result); setError(false); }
        else if (file) void deleteCvFile(file);
      })
      .catch((reason) => {
        if (!active) return;
        report(reason, "download");
        setError(true);
      });
    return () => {
      active = false;
      if (file) void deleteCvFile(file);
    };
  }, [uid, cvPath, isPdf, attempt]);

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

  if (!isPdf) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: t.spacing.md }}>
          <Text style={{ color: t.color.muted }}>
            This CV is a Word document, so it opens outside the app.
          </Text>
          <Button label="Open CV" icon="doc" onPress={() => WebBrowser.openBrowserAsync(url)} />
        </View>
      </Screen>
    );
  }

  return (
    <Pdf
      source={{ uri: `file://${url}` }}
      onError={(reason) => {
        report(reason, "display");
        setError(true);
      }}
      renderActivityIndicator={() => <ActivityIndicator color={t.color.primary} />}
      style={{ flex: 1 }}
    />
  );
}
