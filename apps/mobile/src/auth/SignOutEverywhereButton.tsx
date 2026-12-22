import { Alert } from "react-native";
import { Button } from "../ui/Button";
import { useI18n } from "../i18n/useI18n";
import { useAuth } from "./useAuth";

/**
 * B6: ends every session of this account (other phones, the website), not
 * just this one. For a lost phone or a shared device.
 */
export function SignOutEverywhereButton() {
  const { signOutEverywhere } = useAuth();
  const { t: translate } = useI18n();
  const confirm = () =>
    Alert.alert(
      translate("Sign out on every device?"),
      translate("You'll be signed out here and on every other phone or browser using your account."),
      [
        { text: translate("Cancel"), style: "cancel" },
        { text: translate("Sign out everywhere"), style: "destructive", onPress: () => void signOutEverywhere() },
      ],
    );
  return <Button label="Sign out everywhere" icon="lock" variant="secondary" onPress={confirm} />;
}
