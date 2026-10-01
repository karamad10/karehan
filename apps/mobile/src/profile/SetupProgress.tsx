import { useI18n } from "../i18n/useI18n";
import { StepProgress } from "../ui";

/**
 * Clickable step progress for the profile-setup wizard.
 *
 * The bar itself now lives in `src/ui/StepProgress` — the job-posting form grew
 * the same wizard and there is no reason for the two to drift. This keeps the
 * setup screens' existing props (`leftCount`) and turns them into the shared
 * component's generic `caption`.
 */
export function SetupProgress({
  steps,
  index,
  onJump,
  done,
  leftCount,
}: {
  steps: { key: string; label: string }[];
  index: number;
  onJump: (i: number) => void;
  done?: boolean[];
  leftCount?: number;
}) {
  const i18n = useI18n();
  return (
    <StepProgress
      steps={steps}
      index={index}
      onJump={onJump}
      done={done}
      caption={
        typeof leftCount === "number"
          ? (leftCount ? i18n.t("{count} left", { count: leftCount }) : `${i18n.t("All set")} ✓`)
          : undefined
      }
    />
  );
}
