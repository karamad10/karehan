import { APPLICATION_STATUSES, type ApplicationStatus } from "./application-status";

/**
 * The five-stage ATS funnel from docs/specs/employer-mobile-app.md (Section 3):
 *
 *     Applied -> Screening -> Interview -> Offer -> Hired
 *
 * `application_status` carries two extra legacy values that predate the spec.
 * They are folded in here rather than migrated away, so historical rows keep
 * rendering correctly:
 *
 *   - `shortlisted` counts under **Screening** (it was the old "employer is
 *     still deciding" state, which is what Screening means).
 *   - `rejected` is **off-funnel**: it is terminal and belongs to no stage, so
 *     it is excluded from every bubble count rather than inflating one.
 *
 * This is the single source of truth for the mapping — the funnel UI, the
 * stage-filtered board, and the dashboard summary all read it.
 */
export const ATS_STAGES = ["applied", "screening", "interview", "offer", "hired"] as const;
export type AtsStage = (typeof ATS_STAGES)[number];

const STAGE_STATUSES: Record<AtsStage, readonly ApplicationStatus[]> = {
  applied: ["submitted"],
  screening: ["under_review", "shortlisted"],
  interview: ["interview"],
  offer: ["offer"],
  hired: ["hired"],
};

/** Statuses that make up a stage. Tapping a bubble filters the board by these. */
export function stageStatuses(stage: AtsStage): readonly ApplicationStatus[] {
  return STAGE_STATUSES[stage];
}

export function stageLabel(stage: AtsStage): string {
  switch (stage) {
    case "applied": return "Applied";
    case "screening": return "Screening";
    case "interview": return "Interview";
    case "offer": return "Offer";
    case "hired": return "Hired";
  }
}

/** The stage a status belongs to, or null when it is off-funnel (`rejected`). */
export function stageOf(status: ApplicationStatus): AtsStage | null {
  for (const stage of ATS_STAGES) {
    if (STAGE_STATUSES[stage].includes(status)) return stage;
  }
  return null;
}

export type AtsFunnel = Record<AtsStage, number>;

/**
 * Roll a list of application statuses up into the five bubble counts.
 * Off-funnel statuses are dropped, so the counts never sum to more than the
 * number of live applications.
 */
export function buildFunnel(statuses: readonly ApplicationStatus[]): AtsFunnel {
  const funnel = Object.fromEntries(ATS_STAGES.map((s) => [s, 0])) as AtsFunnel;
  for (const status of statuses) {
    const stage = stageOf(status);
    if (stage) funnel[stage] += 1;
  }
  return funnel;
}

/** Statuses an employer may move an application to, in funnel order. */
export const ASSIGNABLE_STATUSES: readonly ApplicationStatus[] = APPLICATION_STATUSES.filter(
  (s) => s !== "shortlisted",
);
