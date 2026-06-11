import { View } from "react-native";
import { Screen, Display, Text, Button } from "../../src/ui";
import { useTheme } from "../../src/theme/useTheme";
import { useAuth } from "../../src/auth/useAuth";

export default function Suspended() {
  const t = useTheme();
  const { signOut } = useAuth();
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: 12, padding: t.spacing.md }}>
        <Display style={{ fontSize: t.font.size.display }}>Account suspended</Display>
        <Text style={{ color: t.color.muted }}>Your account has been suspended. If you think this is a mistake, contact support.</Text>
        <Button label="Sign out" variant="secondary" onPress={signOut} />
      </View>
    </Screen>
  );
}
