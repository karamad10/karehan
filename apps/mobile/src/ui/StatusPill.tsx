import { statusMeta, type ApplicationStatus } from "@talentsouq/shared";
import { Badge, type BadgeTone } from "./Badge";

/**
 * Application status. Now one <Badge> geometry rather than its own.
 *
 * The old tones misused three tokens at once: `line` (a hairline colour) as an
 * opaque badge fill at 3.90:1, the Premium-only accent for "under review", and
 * `onPrimary` on a success fill at 2.54:1.
 */
const TONES: Record<string, BadgeTone> = {
  neutral: "neutral",
  review: "brand",
  shortlist: "success",
  rejected: "danger",
  hired: "success",
};

export function StatusPill({ status }: { status: ApplicationStatus }) {
  const { label, variant } = statusMeta(status);
  return <Badge label={label} tone={TONES[variant] ?? "neutral"} />;
}
