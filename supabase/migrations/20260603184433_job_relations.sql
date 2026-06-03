create table public.job_skills (
  job_id uuid not null references public.jobs(id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  primary key (job_id, skill_id)
);
create table public.job_bookmarks (
  seeker_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  job_id uuid not null references public.jobs(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (seeker_id, job_id)
);
create table public.job_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_normalized text not null unique
);

alter table public.job_skills enable row level security;
alter table public.job_bookmarks enable row level security;
alter table public.job_categories enable row level security;

create policy "read job skills" on public.job_skills for select to authenticated using (true);
create policy "manage own job skills" on public.job_skills for all to authenticated
  using (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()))
  with check (exists (select 1 from public.jobs j where j.id = job_id and j.employer_id = auth.uid()));

create policy "own bookmarks" on public.job_bookmarks for all to authenticated
  using (seeker_id = auth.uid()) with check (seeker_id = auth.uid());

create policy "read categories" on public.job_categories for select to authenticated using (true);

insert into public.job_categories (name, name_normalized) values
  ('Engineering','engineering'),('Design','design'),('Product','product'),('Sales','sales'),
  ('Marketing','marketing'),('Finance','finance'),('Human Resources','human resources'),
  ('Operations','operations'),('Customer Service','customer service'),('Healthcare','healthcare'),
  ('Education','education'),('Legal','legal'),('Logistics','logistics'),('Hospitality','hospitality'),
  ('Construction','construction'),('Administration','administration'),('Data & Analytics','data & analytics'),
  ('Security','security'),('Retail','retail'),('Other','other')
on conflict (name_normalized) do nothing;
