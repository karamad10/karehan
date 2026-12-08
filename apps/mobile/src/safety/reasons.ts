// What can be reported, and why. No database imports, so screens and tests
// can use these without the client.
export type ReportTarget = "post" | "message" | "thread" | "profile" | "job";
export type ReportReason = "spam" | "harassment" | "hate" | "sexual" | "violence" | "scam" | "fake" | "other";

/** In the order the sheet lists them. Labels are translation keys. */
export const REPORT_REASONS: { reason: ReportReason; label: string }[] = [
  { reason: "spam", label: "Spam" },
  { reason: "scam", label: "Scam or asks for money" },
  { reason: "fake", label: "Fake job or profile" },
  { reason: "harassment", label: "Harassment or bullying" },
  { reason: "hate", label: "Hate speech" },
  { reason: "sexual", label: "Sexual content" },
  { reason: "violence", label: "Violence or threats" },
  { reason: "other", label: "Something else" },
];
