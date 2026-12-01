import { useForm, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "expo-router";
import { linksSchema, type LinksInput } from "@talentsouq/shared";
import { Screen, Display, Input, Button } from "../../src/ui";
import { supabase } from "../../src/lib/supabase";
import { useSeekerProfile } from "../../src/profile/useSeekerProfile";

export default function EditLinks() {
  const router = useRouter();
  const { uid, data, invalidate } = useSeekerProfile();
  const { control, handleSubmit, formState } = useForm<LinksInput>({
    resolver: zodResolver(linksSchema),
    defaultValues: {
      linkedin_url: data?.seeker?.linkedin_url ?? "",
      website_url: data?.seeker?.website_url ?? "",
      github_url: data?.seeker?.github_url ?? "",
    },
    // `values`, not only `defaultValues`: on a cold start the profile is still
    // loading when this screen mounts, and a form filled once from `undefined`
    // stayed blank — then Save wrote those blanks over the real data.
    // `keepDirtyValues` keeps anything already typed when the data arrives.
    values: data?.seeker
      ? {
        linkedin_url: data?.seeker?.linkedin_url ?? "",
        website_url: data?.seeker?.website_url ?? "",
        github_url: data?.seeker?.github_url ?? "",
        }
      : undefined,
    resetOptions: { keepDirtyValues: true },
  });

  const onSubmit = handleSubmit(async (v) => {
    if (!uid) return;
    await supabase
      .from("job_seeker_profiles")
      .update({
        linkedin_url: v.linkedin_url || null,
        website_url: v.website_url || null,
        github_url: v.github_url || null,
      })
      .eq("profile_id", uid);
    invalidate();
    router.back();
  });

  return (
    <Screen scroll>
      <Display style={{ fontSize: 22 }}>Links</Display>
      <Controller
        control={control}
        name="linkedin_url"
        render={({ field, fieldState }) => (
          <Input
            label="LinkedIn URL"
            autoCapitalize="none"
            keyboardType="url"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="github_url"
        render={({ field, fieldState }) => (
          <Input
            label="GitHub URL"
            autoCapitalize="none"
            keyboardType="url"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        control={control}
        name="website_url"
        render={({ field, fieldState }) => (
          <Input
            label="Website URL"
            autoCapitalize="none"
            keyboardType="url"
            value={field.value ?? ""}
            onChangeText={field.onChange}
            error={fieldState.error?.message}
          />
        )}
      />
      <Button
        label="Save"
        loading={formState.isSubmitting}
        disabled={!data?.seeker}
        onPress={onSubmit}
      />
    </Screen>
  );
}
