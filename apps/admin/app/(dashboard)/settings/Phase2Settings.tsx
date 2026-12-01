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

function Switch({ name, title, body, on, onLabel, offLabel }: {
  name: string; title: string; body: string; on: boolean; onLabel: string; offLabel: string;
}) {
  return (
    <form action={setPhase2Switch} className="flex flex-col gap-3 border-t border-line pt-4 lg:flex-row lg:items-center lg:justify-between">
      <input type="hidden" name="key" value={name} />
      <div className="min-w-0">
        <div className="font-semibold text-ink">{title}</div>
        <p className="text-sm text-muted">{body}</p>
      </div>
      <div className="flex shrink-0 items-center gap-4">
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input type="radio" name="enabled" value="false" defaultChecked={!on} className="accent-indigo" />
          {offLabel}
        </label>
        <label className="flex items-center gap-2 text-sm font-medium text-ink">
          <input type="radio" name="enabled" value="true" defaultChecked={on} className="accent-indigo" />
          {onLabel}
        </label>
        <button className="btn-primary" type="submit">Save</button>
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

/** Phase 2 switches (CV Match, Quick Hire) and the match-score weights. */
export function Phase2Settings({ values }: { values: Phase2Values }) {
  const total = Object.values(values.weights).reduce((a, b) => a + b, 0);
  return (
    <>
      <Switch
        name="cv_match_enabled"
        title="CV Match (job seekers)"
        body="Seekers upload a CV and see every live job ranked against it. Off by default; turning it on shows the entry points in the app."
        on={values.cvMatch}
        onLabel="On"
        offLabel="Off"
      />
      <Switch
        name="quick_hire_enabled"
        title="Quick Hire (employers)"
        body="Employers answer four questions and see every candidate ranked against them. Each search uses one CV search credit."
        on={values.quickHire}
        onLabel="On"
        offLabel="Off"
      />
      <Switch
        name="quick_hire_paid_only"
        title="Quick Hire: who can use it"
        body="Every plan, including Free within its 50 monthly searches, or paid plans only."
        on={values.quickHirePaidOnly}
        onLabel="Paid plans only"
        offLabel="Every plan"
      />
      <form action={setMatchWeights} className="flex flex-col gap-3 border-t border-line pt-4">
        <div>
          <div className="font-semibold text-ink">Match score weights</div>
          <p className="text-sm text-muted">
            How much each factor counts in the 0–100 score used by CV Match and Quick Hire. Whole numbers; the score divides by
            their total ({total} now), so they need not add up to 100.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          {WEIGHT_LABELS.map(([key, label]) => (
            <label key={key} className="flex flex-col gap-1 text-sm font-medium text-ink">
              {label}
              <input type="number" name={key} min={0} max={100} step={1} defaultValue={values.weights[key]} className="field w-24" />
            </label>
          ))}
          <button className="btn-primary" type="submit">Save weights</button>
        </div>
      </form>
    </>
  );
}
