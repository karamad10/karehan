import { useEffect, useState } from "react";
import Pdf from "react-native-pdf";
import { Screen, Text } from "../../src/ui";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";
import { signedCvUrl } from "../../src/profile/storage";

export default function CvView() {
  const { uid, data } = useSeekerProfile();
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (uid && data?.seeker?.cv_url) signedCvUrl(uid).then(setUrl);
  }, [uid, data?.seeker?.cv_url]);

  if (!data?.seeker?.cv_url) return <Screen><Text>No CV uploaded yet.</Text></Screen>;
  if (!url) return <Screen><Text>Loading CV…</Text></Screen>;

  return <Pdf source={{ uri: url, cache: true }} style={{ flex: 1 }} />;
}
