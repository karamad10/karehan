import { type ReactNode } from "react";
import { type IconName } from "./Icon";
import { StatePlaceholder } from "./StatePlaceholder";

/**
 * Centred placeholder for empty lists.
 *
 * The medallion used to be `accentTint` with an `accent` glyph, so every empty
 * list in the app wore the Premium/Featured orange — the one colour that is
 * supposed to mean "paid feature" and nothing else.
 */
export function EmptyState({ icon, title, body, action }: { icon: IconName; title: string; body?: string; action?: ReactNode }) {
  return <StatePlaceholder icon={icon} title={title} body={body} action={action} />;
}
