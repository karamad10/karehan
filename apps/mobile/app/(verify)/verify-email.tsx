import { Screen, Button, AuthNotice } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

export default function VerifyEmailScreen() {
  const { signOut } = useAuth();
  return (
    <Screen>
      <AuthNotice
        title="Verify your email"
        body="We sent you a confirmation link. Open it on this device, then reopen the app."
      >
        <Button label="Use a different account" variant="secondary" onPress={signOut} />
      </AuthNotice>
    </Screen>
  );
}
