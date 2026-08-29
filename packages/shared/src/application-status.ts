export const APPLICATION_STATUSES = [
  "submitted",
  "under_review",
  "shortlisted",
  "interview",
  "offer",
  "rejected",
  "hired",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];
export type StatusVariant =
  | "neutral"
  | "review"
  | "shortlist"
  | "interview"
  | "offer"
  | "rejected"
  | "hired";
export function statusMeta(s: ApplicationStatus): { label: string; variant: StatusVariant } {
  switch (s) {
    case "submitted": return { label: "Submitted", variant: "neutral" };
    case "under_review": return { label: "Under review", variant: "review" };
    case "shortlisted": return { label: "Shortlisted", variant: "shortlist" };
    case "interview": return { label: "Interview", variant: "interview" };
    case "offer": return { label: "Offer", variant: "offer" };
    case "rejected": return { label: "Not selected", variant: "rejected" };
    case "hired": return { label: "Hired", variant: "hired" };
  }
}
