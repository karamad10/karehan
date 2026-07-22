import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocalSearchParams, useRouter } from "expo-router";
import { signUpSchema, type SignUpInput, type SignupRole } from "@talentsouq/shared";
import { View } from "react-native";
import { Screen, Input, Button, ServerError, AuthHeader, AuthDivider } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";

export default function SignUpScreen() {
  const { role } = useLocalSearchParams<{ role: SignupRole }>();
  const router = useRouter();
  const { signUpWithEmail, signInWithOAuth } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const [socialProvider, setSocialProvider] = useState<"google" | "apple">();
  const { control, handleSubmit, formState } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", password: "", role: role ?? "job_seeker" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const { error } = await signUpWithEmail(values.email, values.password, values.role);
    if (error) return setServerError(error);
    router.replace({ pathname: "/(verify)/verify-email", params: { email: values.email.trim().toLowerCase() } });
  });

  const onSocialSignUp = async (provider: "google" | "apple") => {
    setServerError(undefined);
    setSocialProvider(provider);
    const { error } = await signInWithOAuth(provider, role ?? "job_seeker");
    setSocialProvider(undefined);
    if (error) setServerError(error);
  };

  return (
    <Screen scroll>
      <AuthHeader eyebrow="Get started" title="Create your account" subtitle="Hire faster. Post once, reach everyone." />
      <LanguageSwitcher />
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="username" autoComplete="email" returnKeyType="next"
          error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry textContentType="newPassword" autoComplete="new-password"
          returnKeyType="go" error={fieldState.error?.message} />
      )} />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Create account" loading={formState.isSubmitting} onPress={onSubmit} />
      <Button label="I already have an account" variant="ghost" onPress={() => router.push("/(auth)/login")} />
      <AuthDivider label="or continue with" />
      <View style={{ flexDirection: "row", gap: 11 }}>
        <View style={{ flex: 1 }}>
          <Button label="Google" variant="secondary" loading={socialProvider === "google"} onPress={() => onSocialSignUp("google")} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Apple" variant="secondary" loading={socialProvider === "apple"} onPress={() => onSocialSignUp("apple")} />
        </View>
      </View>
    </Screen>
  );
}
