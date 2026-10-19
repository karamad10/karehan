// Shared normalizers for job rows fetched with the standard nested selects
// (`employer_profiles(company_name, logo_url, is_featured_employer, license_verified)`,
// `job_skills(skills(name))`).
// Dedups the company/skill mapping that was copy-pasted across the jobs hooks.

type CompanyRel = {
  company_name: string | null;
  logo_url: string | null;
  is_featured_employer?: boolean | null;
  license_verified?: boolean | null;
} | null;
type SkillRel = { skills: { name: string } | null };

export type JobCompany = {
  name: string | null;
  logo_url: string | null;
  /** Premium's org-level badge, distinct from a job's own `is_featured`. */
  isFeaturedEmployer: boolean;
  /** Vetted by a TRIOVATE admin (employer_profiles.license_verified). */
  verified: boolean;
};

/** Flatten the employer_profiles join into a compact company object. */
export function mapCompany(ep: CompanyRel): JobCompany | null {
  return ep
    ? { name: ep.company_name, logo_url: ep.logo_url, isFeaturedEmployer: !!ep.is_featured_employer, verified: !!ep.license_verified }
    : null;
}

/** Pull skill names out of the job_skills(skills(name)) join. */
export function mapSkillNames(rels: SkillRel[] | null | undefined): string[] {
  return (rels ?? []).map((s) => s.skills?.name).filter((n): n is string => !!n);
}

/** Normalize a job row: keep its fields, add `company` and `skillNames`. */
export function withCompany<T extends { employer_profiles?: CompanyRel; job_skills?: SkillRel[] | null }>(job: T) {
  return { ...job, company: mapCompany(job.employer_profiles ?? null), skillNames: mapSkillNames(job.job_skills) };
}
