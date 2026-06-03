create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_normalized text not null unique,
  is_custom boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.job_seeker_skills (
  profile_id uuid not null references public.job_seeker_profiles(profile_id) on delete cascade,
  skill_id uuid not null references public.skills(id) on delete cascade,
  primary key (profile_id, skill_id)
);

alter table public.skills enable row level security;
alter table public.job_seeker_skills enable row level security;

create policy "read predefined or own skills" on public.skills
  for select using (is_custom = false or created_by = auth.uid());
create policy "insert own custom skill" on public.skills
  for insert with check (is_custom = true and created_by = auth.uid());

create policy "own seeker skills" on public.job_seeker_skills
  for all using (auth.uid() = profile_id) with check (auth.uid() = profile_id);

insert into public.skills (name, name_normalized, is_custom) values
  ('JavaScript','javascript',false),('TypeScript','typescript',false),('React','react',false),
  ('React Native','react native',false),('Node.js','node.js',false),('Python','python',false),
  ('Java','java',false),('C#','c#',false),('PHP','php',false),('SQL','sql',false),
  ('PostgreSQL','postgresql',false),('AWS','aws',false),('Docker','docker',false),('Figma','figma',false),
  ('UI/UX Design','ui/ux design',false),('Product Management','product management',false),
  ('Project Management','project management',false),('Digital Marketing','digital marketing',false),
  ('SEO','seo',false),('Content Writing','content writing',false),('Sales','sales',false),
  ('Customer Service','customer service',false),('Accounting','accounting',false),('Finance','finance',false),
  ('Data Analysis','data analysis',false),('Excel','excel',false),('Communication','communication',false),
  ('Leadership','leadership',false),('Arabic','arabic',false),('English','english',false),
  ('Graphic Design','graphic design',false),('Android','android',false),('iOS','ios',false),
  ('DevOps','devops',false),('Cybersecurity','cybersecurity',false),('Machine Learning','machine learning',false),
  ('HR','hr',false),('Recruiting','recruiting',false),('Logistics','logistics',false),('Operations','operations',false)
on conflict (name_normalized) do nothing;
