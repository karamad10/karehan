import { Segmented } from "@/components/Segmented";
import { SubmitButton } from "@/components/SubmitButton";
import { setMatchWeights, setPhase2Switch } from "./actions";

export type Phase2Values = {
  cvMatch: boolean;
  quickHire: boolean;
  quickHirePaidOnly: boolean;
  weights: Record<"skills" | "qualifications" | "location_visa" | "salary" | "activity", number>;
};

export const DEFAULT_MATCH_WEIGHTS: Phase2Values["weights"] = {
  skills: 40,
  qualifications: 20,
  location_visa: 15,
  salary: 15,
  activity: 10,
};

/** One feature switch: what it does in plain words, Off/On, and its own Save. */
export function Switch({ name, title, body, on, onLabel, offLabel, action = setPhase2Switch, hiddenKey = true }: {
  name: string; title: string; body: string; on: boolean; onLabel: string; offLabel: string;
  action?: (formData: FormData) => Promise<void>; hiddenKey?: boolean;
}) {
  return (
    <form action={action} className="flex flex-col gap-3 border-t border-lineSoft py-4 first:border-t-0 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between">
      {hiddenKey ? <input type="hidden" name="key" value={name} /> : null}
      <div className="min-w-0 max-w-2xl">
        <div className="font-medium text-ink">{title}</div>
        <p className="text-sm text-muted">{body}</p>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <Segmented
          name="enabled"
          label={title}
          defaultValue={on ? "true" : "false"}
          options={[{ value: "false", label: offLabel }, { value: "true", label: onLabel }]}
        />
        <SubmitButton tone="secondary" pendingText="Saving…" doneText="Saved">Save</SubmitButton>
      </div>
    </form>
  );
}

const WEIGHT_LABELS: [keyof Phase2Values["weights"], string][] = [
  ["skills", "Skills"],
  ["qualifications", "Qualifications"],
  ["location_visa", "Location & visa"],
  ["salary", "Salary"],
  ["activity", "Activity"],
];

/** The feature switches (CV Match, Quick Hire). */
export function FeatureSwitches({ values }: { values: Phase2Values }) {
  return (
    <>
      <Switch
        name="cv_match_enabled"
        title="CV Match for job seekers"
        body="Job seekers upload a CV and see every live job ranked against it. When off, the app hides it."
        on={values.cvMatch}
        onLabel="On"
        offLabel="Off"
      />
      <Switch
        name="quick_hire_enabled"
        title="Quick Hire for employers"
        body="Employers answer four questions and see the best candidates ranked for them. Each search uses one CV search credit."
        on={values.quickHire}
        onLabel="On"
        offLabel="Off"
      />
      <Switch
        name="quick_hire_paid_only"
        title="Who can use Quick Hire"
        body="Every plan (Free accounts get 50 searches a month), or only employers on a paid plan."
        on={values.quickHirePaidOnly}
        onLabel="Paid plans only"
        offLabel="Every plan"
      />
    </>
  );
}

/** How much each factor counts in the match score. */
export function MatchWeights({ values }: { values: Phase2Values }) {
  const total = Object.values(values.weights).reduce((a, b) => a + b, 0);
  return (
    <form action={setMatchWeights} className="flex flex-col gap-4">
      <p className="text-sm text-muted">
        How much each thing counts when CV Match and Quick Hire score a person against a job (0–100). A bigger number means it matters more.
        They don&rsquo;t need to add up to 100 (they add up to {total} now).
      </p>
      <div className="flex flex-wrap items-end gap-4">
        {WEIGHT_LABELS.map(([key, label]) => (
          <label key={key} className="flex flex-col gap-1.5">
            <span className="field-label">{label}</span>
            <input type="number" name={key} min={0} max={100} step={1} defaultValue={values.weights[key]} className="field w-28" />
          </label>
        ))}
        <SubmitButton pendingText="Saving…" doneText="Saved">Save weights</SubmitButton>
      </div>
    </form>
  );
}
