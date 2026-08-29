export type Greeting = "Morning" | "Afternoon" | "Evening";

/** Time-of-day aware greeting, shared by both home surfaces. */
export function greetingFor(date = new Date()): Greeting {
  const h = date.getHours();
  if (h < 12) return "Morning";
  if (h < 18) return "Afternoon";
  return "Evening";
}

/** The greeting as a full sentence-case phrase: "Good morning". */
export function greetingLabel(date = new Date()): string {
  return `Good ${greetingFor(date).toLowerCase()}`;
}
