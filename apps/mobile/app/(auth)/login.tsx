import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { loginSchema, type LoginInput } from "@talentsouq/shared";
import { View } from "react-native";
import { Screen, Input, Button, ServerError, AuthHeader, AuthDivider } from "../../src/ui";
import { useAuth } from "../../src/auth/useAuth";
import { LanguageSwitcher } from "../../src/i18n/LanguageSwitcher";
import { DevQuickLogin, DEV_LOGIN_DEFAULTS } from "../../src/auth/DevQuickLogin";

export default function LoginScreen() {
  const router = useRouter();
  const { signInWithEmail, signInWithOAuth } = useAuth();
  const [serverError, setServerError] = useState<string>();
  const [socialProvider, setSocialProvider] = useState<"google" | "apple">();
  const { control, handleSubmit, setValue, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    // Prefill a seeded test account in dev builds for one-tap local logins.
    defaultValues: DEV_LOGIN_DEFAULTS,
  });

  const onSubmit = handleSubmit(async (values) => {
    setServerError(undefined);
    const { error } = await signInWithEmail(values.email, values.password);
    if (error) setServerError(error); // success → root guard redirects
  });

  const onSocialSignIn = async (provider: "google" | "apple") => {
    setServerError(undefined);
    setSocialProvider(provider);
    const { error } = await signInWithOAuth(provider);
    setSocialProvider(undefined);
    if (error) setServerError(error);
  };

  return (
    <Screen scroll>
      <AuthHeader eyebrow="Welcome back" title="Sign in" subtitle="Pick up where you left off." />
      <LanguageSwitcher />
      <Controller control={control} name="email" render={({ field, fieldState }) => (
        <Input label="Email" value={field.value} onChangeText={field.onChange}
          autoCapitalize="none" autoCorrect={false} keyboardType="email-address"
          textContentType="username" autoComplete="email" returnKeyType="next"
          error={fieldState.error?.message} />
      )} />
      <Controller control={control} name="password" render={({ field, fieldState }) => (
        <Input label="Password" value={field.value} onChangeText={field.onChange}
          secureTextEntry textContentType="password" autoComplete="current-password"
          returnKeyType="go" error={fieldState.error?.message} />
      )} />
      {serverError ? <ServerError message={serverError} /> : null}
      <Button label="Log in" loading={formState.isSubmitting} onPress={onSubmit} />
      <DevQuickLogin
        onPick={(email, password) => {
          setValue("email", email);
          setValue("password", password);
          setServerError(undefined);
          signInWithEmail(email, password).then(({ error }) => {
            if (error) setServerError(error);
          });
        }}
      />
      <Button label="Forgot password?" variant="ghost" onPress={() => router.push("/(auth)/forgot-password")} />
      <AuthDivider label="or continue with" />
      <View style={{ flexDirection: "row", gap: 11 }}>
        <View style={{ flex: 1 }}>
          <Button label="Google" variant="secondary" loading={socialProvider === "google"} onPress={() => onSocialSignIn("google")} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label="Apple" variant="secondary" loading={socialProvider === "apple"} onPress={() => onSocialSignIn("apple")} />
        </View>
      </View>
    </Screen>
  );
}
