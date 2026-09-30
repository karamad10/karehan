import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Text } from "./Text";
import { useI18n } from "../i18n/useI18n";

/** Inline form-level error note (auth screens, submissions). */
export function ServerError({ message }: { message: string }) {
  const t = useTheme();
  const i18n = useI18n();
  return (
    <View style={{ backgroundColor: t.color.dangerTint, borderRadius: t.radius.md, padding: 12 }}>
      {/* Client and auth errors are English keys; a server's own sentence has no
          entry and is shown as sent. */}
      <Text raw style={{ color: t.color.danger, fontSize: t.font.size.meta }}>{i18n.t(message)}</Text>
    </View>
  );
}
