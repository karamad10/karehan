import { statusMeta, type ApplicationStatus, type StatusVariant } from "@talentsouq/shared";
import { Badge, type BadgeTone } from "./Badge";
import { useI18n } from "../i18n/useI18n";

/**
 * Application status, on the shared <Badge> geometry.
 *
 * The old tones misused three tokens at once: `line` (a hairline colour) as an
 * opaque badge fill at 3.90:1, the Premium-only `accent` for "under review" and
 * again for "offer", and `onPrimary` on a success fill at 2.54:1.
 *
 * Colour encodes the STATE CLASS, not the individual stage — pending, in play,
 * won, lost. The label already says which stage it is; painting six stages six
 * different colours is what made the old UI read as noise.
 *
 * Keyed by StatusVariant (not `string`) so adding a funnel stage to the shared
 * enum fails the typecheck here rather than silently falling back at runtime.
 */
const TONES: Record<StatusVariant, BadgeTone> = {
  neutral: "neutral",
  review: "brand",
  shortlist: "brand",
  interview: "brand",
  offer: "success",
  hired: "success",
  rejected: "danger",
};

export function StatusPill({ status, count }: { status: ApplicationStatus; count?: number }) {
  const i18n = useI18n();
  const { label, variant } = statusMeta(status);
  // `count` turns the pill into a tally ("Submitted · 1") for the home
  // breakdown. Translate first, then append: "Submitted · 1" is not a key, so
  // the tally used to leave the status in English.
  const text = i18n.t(label);
  return <Badge raw label={count === undefined ? text : `${text} · ${count}`} tone={TONES[variant]} />;
}
