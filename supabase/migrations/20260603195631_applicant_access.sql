create policy "employer reads applicant profile" on public.profiles
  for select to authenticated using (
    role = 'job_seeker' and exists (
      select 1 from public.applications a join public.jobs j on a.job_id = j.id
      where a.seeker_id = profiles.id and j.employer_id = auth.uid()));

create policy "employer reads applicant seeker_profile" on public.job_seeker_profiles
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = job_seeker_profiles.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant experience" on public.work_experience
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = work_experience.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant education" on public.education
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = education.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant skills link" on public.job_seeker_skills
  for select to authenticated using (exists (
    select 1 from public.applications a join public.jobs j on a.job_id = j.id
    where a.seeker_id = job_seeker_skills.profile_id and j.employer_id = auth.uid()));

create policy "employer reads applicant skill names" on public.skills
  for select to authenticated using (exists (
    select 1 from public.job_seeker_skills jss
    join public.applications a on a.seeker_id = jss.profile_id
    join public.jobs j on a.job_id = j.id
    where jss.skill_id = skills.id and j.employer_id = auth.uid()));

create policy "employer reads applicant cv" on storage.objects
  for select to authenticated using (
    bucket_id = 'cvs' and exists (
      select 1 from public.applications a join public.jobs j on a.job_id = j.id
      where a.seeker_id::text = (storage.foldername(name))[1] and j.employer_id = auth.uid()));
