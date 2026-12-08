// The company line on a job, wherever one shows (app, website, job emails).
// A recruitment agency can post for a client and keep the client's name
// private (jobs.is_confidential); the posting then reads "Client of {agency}"
// under the agency's logo. Every other job shows its employer, as before.
// Mirrored in supabase/functions/_shared/job-match-email.ts (companyLabel):
// edge functions cannot import this package.

export type JobCompanyInput = {
  /** The employer's (for a confidential job, the agency's) company name. */
  companyName: string | null | undefined;
  isConfidential?: boolean | null;
};

export function jobCompanyLabel(job: JobCompanyInput, lang: "en" | "ar" = "en"): string | null {
  const name = job.companyName?.trim() || null;
  if (!job.isConfidential) return name;
  if (!name) return lang === "ar" ? "عميل سرّي" : "Confidential client";
  return lang === "ar" ? `عميل لدى ${name}` : `Client of ${name}`;
}
