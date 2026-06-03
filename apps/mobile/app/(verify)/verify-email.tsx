import { Screen, Text, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

export default function VerifyEmailScreen() {
  const { signOut } = useAuth();
  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Verify your email</Text>
      <Text style={{ color: "#6b7280" }}>
        We sent you a confirmation link. Open it on this device, then reopen the app.
      </Text>
      <Button label="Use a different account" accent="seeker" onPress={signOut} />
    </Screen>
  );
}
