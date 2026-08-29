import { Button } from "./Button";
import { StatePlaceholder } from "./StatePlaceholder";

/** Centered failure placeholder with a retry action, sibling to EmptyState. */
export function ErrorState({
  title = "Something went wrong",
  body = "We couldn't load this right now. Please try again.",
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  return (
    <StatePlaceholder
      icon="close"
      tone="danger"
      title={title}
      body={body}
      action={onRetry ? <Button label="Try again" icon="withdraw" variant="secondary" size="sm" onPress={onRetry} /> : undefined}
    />
  );
}
