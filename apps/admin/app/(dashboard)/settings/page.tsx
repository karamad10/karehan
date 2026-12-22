import { SlidersHorizontal, Sparkles } from "lucide-react";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { requireAdmin } from "@/lib/requireAdmin";
import { PageHeader, Panel } from "@/components/ui";
import { setGenderPreferenceEnabled } from "./actions";
import { DEFAULT_MATCH_WEIGHTS, FeatureSwitches, MatchWeights, Switch, type Phase2Values } from "./Phase2Settings";
import { JOB_MATCH_SETTING_KEYS, JobMatchEmails, jobMatchSettingsFrom, type JobMatchEmailWeek } from "./JobMatchEmails";

export default async function SettingsPage() {
  await requireAdmin("owner");
  const db = supabaseAdmin();
  const [{ data: genderSetting }, { data: phase2Rows }, { data: jobMatchRows }, { data: jobMatchWeeks }] = await Promise.all([
    db.from("app_settings").select("value").eq("key", "gender_preference_enabled").maybeSingle(),
    db.from("app_settings").select("key, value").in("key", ["cv_match_enabled", "quick_hire_enabled", "quick_hire_paid_only", "match_weights"]),
    db.from("app_settings").select("key, value").in("key", [...JOB_MATCH_SETTING_KEYS]),
    db.rpc("job_match_email_stats", { p_weeks: 8 }),
  ]);

  const phase2Map = Object.fromEntries(((phase2Rows ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value]));
  const phase2: Phase2Values = {
    cvMatch: phase2Map.cv_match_enabled === true,
    quickHire: phase2Map.quick_hire_enabled === true,
    quickHirePaidOnly: phase2Map.quick_hire_paid_only === true,
    weights: { ...DEFAULT_MATCH_WEIGHTS, ...((phase2Map.match_weights as Partial<Phase2Values["weights"]> | undefined) ?? {}) },
  };
  const jobMatch = jobMatchSettingsFrom(Object.fromEntries(((jobMatchRows ?? []) as { key: string; value: unknown }[]).map((r) => [r.key, r.value])));

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow="Settings"
        title="App settings"
        description="Switch app features on or off, and choose how matching and job emails work. Each setting saves on its own and reaches the app within a few minutes."
      />

      <Panel title="Features in the app" icon={Sparkles}>
        <FeatureSwitches values={phase2} />
        <div className="border-t border-lineSoft pt-4">
          <Switch
            name="gender_preference_enabled"
            title="Gender preference on jobs"
            body="When shown, employers can set a gender preference on a job and job seekers can filter by it."
            on={genderSetting?.value === true}
            onLabel="Shown"
            offLabel="Hidden"
            action={setGenderPreferenceEnabled}
            hiddenKey={false}
          />
        </div>
      </Panel>

      <Panel title="How matching scores people" icon={SlidersHorizontal}>
        <MatchWeights values={phase2} />
      </Panel>

      <JobMatchEmails weeks={(jobMatchWeeks ?? []) as JobMatchEmailWeek[]} settings={jobMatch} />
    </div>
  );
}
