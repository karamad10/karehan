export type Greeting = "morning" | "afternoon" | "evening";

/** Time-of-day aware greeting, shared by both home surfaces. */
export function greetingFor(date = new Date()): Greeting {
  const h = date.getHours();
  if (h < 12) return "morning";
  if (h < 18) return "afternoon";
  return "evening";
}

const GREETING_LABELS: Record<Greeting, string> = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
};

/**
 * The greeting as a full sentence-case phrase — "Good morning" — and a
 * translation key as it stands. It used to be glued together as
 * `Good ${part}`, which no table entry could match.
 */
export function greetingLabel(date: Date | Greeting = new Date()): string {
  return GREETING_LABELS[typeof date === "string" ? date : greetingFor(date)];
}

/**
 * "Good evening, Sahar": the greeting with the first name, in the app's
 * language. Falls back to the bare greeting when there is no name yet.
 */
export function greetingWithName(
  t: (key: string, vars?: Record<string, string | number>) => string,
  fullName: string | null | undefined,
  date: Date = new Date(),
): string {
  const greeting = t(greetingLabel(date));
  const first = (fullName ?? "").trim().split(/\s+/)[0];
  return first ? t("{greeting}, {name}", { greeting, name: first }) : greeting;
}
