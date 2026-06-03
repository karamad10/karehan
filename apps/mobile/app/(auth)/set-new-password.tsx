import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { newPasswordSchema } from "@karehan/shared";
import { Screen, Text, Input, Button } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";

// TODO: On-device deep-link token exchange (parsing the recovery URL that opens
// the app and calling supabase.auth.setSession with the tokens from the URL) is
// handled by device/native behavior and expo-linking. This wiring should be
// verified on-device (similar to OAuth). The in-app flow (this screen + the
// "recovering" state machine) is complete; only the initial URL token exchange
// from the email link to a live recovery session remains as an on-device task.

type FormInput = { password: string; confirm: string };

export default function SetNewPasswordScreen() {
  const { setNewPassword } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const [succeeded, setSucceeded] = useState(false);

  const { control, handleSubmit, formState } = useForm<FormInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirm: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const { error } = await setNewPassword(values.password);
    if (error) {
      setServerError(error);
    } else {
      setSucceeded(true);
      // Success: the root guard will redirect once `recovering` clears in AuthProvider.
    }
  });

  if (succeeded) {
    return (
      <Screen>
        <Text style={{ fontSize: 22, fontWeight: "800" }}>Password updated!</Text>
        <Text style={{ color: "#6b7280" }}>You are now signed in with your new password.</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <Text style={{ fontSize: 22, fontWeight: "800" }}>Set new password</Text>
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <Input
            label="New password"
            value={field.value}
            onChangeText={field.onChange}
            secureTextEntry
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="confirm"
        render={({ field, fieldState }) => (
          <Input
            label="Confirm password"
            value={field.value}
            onChangeText={field.onChange}
            secureTextEntry
            error={fieldState.error?.message}
          />
        )}
      />
      {serverError ? <Text style={{ color: "#ff3b30" }}>{serverError}</Text> : null}
      <Button label="Update password" loading={formState.isSubmitting} onPress={onSubmit} />
    </Screen>
  );
}
