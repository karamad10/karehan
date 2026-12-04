import { aboutSchema, formatHeadline, formatJobTitle, type Database } from "@talentsouq/shared";
import { supabase } from "../lib/supabase";
import { addSkill } from "./skills";
import type { ImportDraft } from "../match/api";

/** "Senior Designer|Rasm Studio" — how two entries are recognised as the same job. */
const jobKey = (title: string, company: string) => `${title.trim().toLowerCase()}|${company.trim().toLowerCase()}`;
const schoolKey = (institution: string, degree: string | null) =>
  `${institution.trim().toLowerCase()}|${(degree ?? "").trim().toLowerCase()}`;

export type ExistingProfile = {
  experience: { id: string; title: string; company: string }[];
  education: { id: string; institution: string; degree: string | null }[];
  skills: { name?: string | null }[];
};

/**
 * Writes a reviewed CV draft to the profile.
 *
 * `replace` swaps out the experience and education already on the profile;
 * otherwise only entries the profile does not have yet are added, so running
 * the import twice does not list every job twice. Fields the seeker cleared on
 * the review screen are left as they were on the profile, not blanked.
 */
export async function saveImportDraft(
  uid: string,
  draft: ImportDraft,
  existing: ExistingProfile,
  { replace }: { replace: boolean },
): Promise<void> {
  const name = draft.fullName?.replace(/\s+/g, " ").trim();
  if (name && name.length >= 2) {
    const { error } = await supabase.from("profiles").update({ full_name: name.slice(0, 120) }).eq("id", uid);
    if (error) throw error;
  }

  // Only a phone the profile form would accept, so a CV's "050 123 4567 (UAE)"
  // never blocks the save; the seeker can fix it on the profile.
  const phone = draft.phone && aboutSchema.shape.phone.safeParse(draft.phone).success ? draft.phone : null;
  const seeker: Database["public"]["Tables"]["job_seeker_profiles"]["Update"] = {};
  if (draft.headline) seeker.headline = formatHeadline(draft.headline).slice(0, 120);
  if (draft.summary) seeker.bio = draft.summary.slice(0, 600);
  if (phone) seeker.phone = phone;
  if (draft.city) seeker.location = draft.city;
  if (draft.countryCode && /^[A-Z]{2}$/.test(draft.countryCode)) seeker.country_code = draft.countryCode;
  if (draft.totalExperienceYears !== null) seeker.total_experience_years = draft.totalExperienceYears;
  if (draft.linkedinUrl) seeker.linkedin_url = draft.linkedinUrl;
  if (draft.websiteUrl) seeker.website_url = draft.websiteUrl;
  if (Object.keys(seeker).length) {
    const { error } = await supabase.from("job_seeker_profiles").update(seeker).eq("profile_id", uid);
    if (error) throw error;
  }

  if (replace) {
    if (existing.experience.length) {
      const { error } = await supabase.from("work_experience").delete().eq("profile_id", uid);
      if (error) throw error;
    }
    if (existing.education.length) {
      const { error } = await supabase.from("education").delete().eq("profile_id", uid);
      if (error) throw error;
    }
  }

  const haveJobs = new Set(replace ? [] : existing.experience.map((e) => jobKey(e.title, e.company)));
  const jobs = draft.experience
    .filter((e) => e.title.trim() && e.company.trim() && e.startMonth)
    .filter((e) => !haveJobs.has(jobKey(formatJobTitle(e.title), e.company)) && !haveJobs.has(jobKey(e.title, e.company)))
    .map((e) => ({
      profile_id: uid,
      title: formatJobTitle(e.title).slice(0, 120),
      company: e.company.trim().slice(0, 120),
      start_date: `${e.startMonth}-01`,
      end_date: e.isCurrent || !e.endMonth ? null : `${e.endMonth}-01`,
      is_current: e.isCurrent,
      description: e.description.trim() || null,
    }));
  if (jobs.length) {
    const { error } = await supabase.from("work_experience").insert(jobs);
    if (error) throw error;
  }

  const haveSchools = new Set(replace ? [] : existing.education.map((e) => schoolKey(e.institution, e.degree)));
  const schools = draft.education
    .filter((e) => e.institution.trim())
    .filter((e) => !haveSchools.has(schoolKey(e.institution, e.degree)))
    .map((e) => ({
      profile_id: uid,
      institution: e.institution.trim().slice(0, 160),
      degree: e.degree?.trim() || null,
      field_of_study: e.fieldOfStudy?.trim() || null,
      start_year: e.startYear,
      end_year: e.endYear,
    }));
  if (schools.length) {
    const { error } = await supabase.from("education").insert(schools);
    if (error) throw error;
  }

  const haveSkills = new Set(existing.skills.map((s) => (s.name ?? "").toLowerCase()));
  for (const skill of draft.skills) {
    if (!haveSkills.has(skill.toLowerCase())) await addSkill(skill);
  }
}
