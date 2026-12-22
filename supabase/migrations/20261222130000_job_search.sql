-- B1 · Arabic and English job search (pre-launch register K034–K036, K095, K096, K099, K100).
--
-- Before this, the app searched with `title ilike '%kw%' or description ilike '%kw%'`
-- and the website with a literal ilike on title, Arabic title, location and company.
-- Neither knew that «دبي» is Dubai, that «إدارة» and «اداره» are the same word, or
-- that «المحاسب» contains «محاسب»; the app didn't search company names or skills.
--
-- How it works:
--   * private.search_norm() turns any text into one comparable form: lower case,
--     no Arabic diacritics or tatweel, أ/إ/آ/ٱ→ا, ة→ه, ى→ي, ؤ→و, ئ→ي, Arabic-Indic
--     digits → 0-9, punctuation → space, and the «ال» prefix dropped from words.
--   * public.job_search holds that form for every job (title, company, skills,
--     category, location, description). Triggers keep it current. It's a separate
--     table on purpose: writing to `jobs` would fire the embedding, credit and
--     alert triggers every time a skill or a company name changed.
--   * public.search_aliases maps names that don't share letters: places
--     (Dubai/دبي/Dubayy) and common job titles (accountant/محاسب). A country lists
--     its cities as children, so "Saudi" finds a job in "Riyadh", but "Dubai"
--     doesn't pull in Sharjah.
--   * A query becomes a list of requirements. Every requirement must match; each
--     one is a set of alternatives (the word, a light stem of it, or the whole
--     alias group it belongs to).
--   * Results are ranked: a match in the title beats company/skills/location,
--     which beats the description; the whole query inside the title gets a bonus;
--     then featured, then newest.
--
-- Entry points:
--   * public.search_jobs(p_query, p_location): setof jobs, for the app. Security
--     invoker, so the normal jobs RLS still decides what a user sees.
--   * public.job_search_hits(...): the matcher behind it (definer, because
--     job_search and the private helpers aren't readable by users). It only
--     returns jobs the caller could see anyway, so it can't leak hidden jobs.
--   * public.public_jobs(...): the website board, now on the same matcher.

-- ── Normalisation ────────────────────────────────────────────────────────────
create or replace function private.search_norm(t text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select btrim(regexp_replace(
    regexp_replace(
      regexp_replace(
        translate(
          regexp_replace(lower(coalesce(t, '')), '[ً-ٰٟـ]', '', 'g'),
          'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹',
          'اااايهوي01234567890123456789'),
        '[^a-z0-9À-ɏء-ي]+', ' ', 'g'),
      '(^| )ال([^ ]{3,})', '\1\2', 'g'),
    '\s+', ' ', 'g'));
$$;

-- A light stem for query words only (the index keeps whole words, and matching
-- is "contains"): «مهندسين»→«مهندس», «محاسبه»→«محاسب», "accountants"→"accountant".
create or replace function private.search_stem(w text)
returns text
language sql
immutable
parallel safe
set search_path = ''
as $$
  select case
    when w ~ '[ء-ي]' and char_length(w) >= 5 then
      case
        when w ~ '(ات|ون|ين)$' then left(w, -2)
        when w ~ 'ه$' then left(w, -1)
        else w
      end
    when w ~ '^[a-z]+$' and char_length(w) >= 5 and w ~ 's$' and w !~ 'ss$' then left(w, -1)
    else w
  end;
$$;

-- ── Aliases ──────────────────────────────────────────────────────────────────
create table if not exists public.search_aliases (
  id bigint generated always as identity primary key,
  group_key text not null,
  parent_key text,
  kind text not null check (kind in ('place', 'title')),
  term text not null,
  term_norm text generated always as (private.search_norm(term)) stored,
  unique (group_key, term)
);
create index if not exists search_aliases_term_norm_idx on public.search_aliases (term_norm);
create index if not exists search_aliases_parent_idx on public.search_aliases (parent_key);
alter table public.search_aliases enable row level security;
revoke all on public.search_aliases from anon, authenticated;
comment on table public.search_aliases is
  'Search synonyms (places, job titles) in English and Arabic. Read only by the search functions. A row with parent_key belongs to that group too (a city under its country).';

-- ── Per-job search text ──────────────────────────────────────────────────────
create table if not exists public.job_search (
  job_id uuid primary key references public.jobs(id) on delete cascade,
  s_title text not null default '',
  s_all text not null default '',
  s_body text not null default '',
  s_location text not null default '',
  updated_at timestamptz not null default now()
);
alter table public.job_search enable row level security;
revoke all on public.job_search from anon, authenticated;
comment on table public.job_search is
  'Normalised search text per job, kept current by triggers. Not readable by users: search goes through search_jobs / job_search_hits / public_jobs.';

create or replace function private.refresh_job_search(p_job uuid)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.job_search as js (job_id, s_title, s_all, s_body, s_location, updated_at)
  select j.id,
    private.search_norm(concat_ws(' ', j.title, j.title_ar, j.designation)),
    private.search_norm(concat_ws(' ',
      j.title, j.title_ar, j.designation, j.category, j.location_text,
      ep.company_name,
      case when not coalesce(j.is_confidential, false) then cc.name end,
      (select string_agg(s.name, ' ') from public.job_skills jsk join public.skills s on s.id = jsk.skill_id where jsk.job_id = j.id))),
    private.search_norm(concat_ws(' ', j.description, j.description_ar)),
    private.search_norm(j.location_text),
    now()
  from public.jobs j
  left join public.employer_profiles ep on ep.profile_id = j.employer_id
  left join public.client_companies cc on cc.id = j.client_company_id
  where j.id = p_job
  on conflict (job_id) do update
    set s_title = excluded.s_title, s_all = excluded.s_all, s_body = excluded.s_body,
        s_location = excluded.s_location, updated_at = excluded.updated_at;
$$;

create or replace function private.job_search_on_job()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.refresh_job_search(new.id);
  return null;
end;
$$;

create or replace function private.job_search_on_skill()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform private.refresh_job_search(old.job_id);
  else
    perform private.refresh_job_search(new.job_id);
  end if;
  return null;
end;
$$;

create or replace function private.job_search_on_company()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.refresh_job_search(j.id) from public.jobs j where j.employer_id = new.profile_id;
  return null;
end;
$$;

create or replace function private.job_search_on_client()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform private.refresh_job_search(j.id) from public.jobs j where j.client_company_id = new.id;
  return null;
end;
$$;

drop trigger if exists job_search_refresh on public.jobs;
create trigger job_search_refresh
  after insert or update of title, title_ar, designation, category, location_text, description, description_ar,
    employer_id, client_company_id, is_confidential
  on public.jobs
  for each row execute function private.job_search_on_job();

drop trigger if exists job_search_refresh on public.job_skills;
create trigger job_search_refresh
  after insert or delete on public.job_skills
  for each row execute function private.job_search_on_skill();

drop trigger if exists job_search_refresh on public.employer_profiles;
create trigger job_search_refresh
  after update of company_name on public.employer_profiles
  for each row when (old.company_name is distinct from new.company_name)
  execute function private.job_search_on_company();

drop trigger if exists job_search_refresh on public.client_companies;
create trigger job_search_refresh
  after update of name on public.client_companies
  for each row when (old.name is distinct from new.name)
  execute function private.job_search_on_client();

revoke execute on function private.refresh_job_search(uuid) from public, anon, authenticated;
revoke execute on function private.job_search_on_job() from public, anon, authenticated;
revoke execute on function private.job_search_on_skill() from public, anon, authenticated;
revoke execute on function private.job_search_on_company() from public, anon, authenticated;
revoke execute on function private.job_search_on_client() from public, anon, authenticated;

-- ── Query → requirements ─────────────────────────────────────────────────────
-- Returns a jsonb array of requirements, each an array of alternatives, e.g.
-- 'محاسب دبي' → [["accountant","محاسب",…],["dubai","دبي","dubayy"]].
-- Alias phrases are taken longest first ("abu dhabi" before "abu"), then the
-- remaining words each become a requirement of {word, stem}. At most 8.
create or replace function private.search_requirements(p_q text)
returns jsonb
language plpgsql
stable
set search_path = public
as $$
declare
  qn text := ' ' || private.search_norm(left(coalesce(p_q, ''), 120)) || ' ';
  out jsonb := '[]'::jsonb;
  g record;
  alts jsonb;
  w text;
begin
  if btrim(qn) = '' then
    return null;
  end if;

  for g in
    select a.term_norm
    from public.search_aliases a
    where a.term_norm <> '' and position(' ' || a.term_norm || ' ' in qn) > 0
    group by a.term_norm
    order by char_length(a.term_norm) desc, a.term_norm
  loop
    continue when position(' ' || g.term_norm || ' ' in qn) = 0;  -- already used by a longer phrase
    select jsonb_agg(distinct t.term_norm) into alts
    from public.search_aliases t
    where t.term_norm <> ''
      and (t.group_key in (select a.group_key from public.search_aliases a where a.term_norm = g.term_norm)
           or t.parent_key in (select a.group_key from public.search_aliases a where a.term_norm = g.term_norm));
    out := out || jsonb_build_array(alts);
    qn := replace(qn, ' ' || g.term_norm || ' ', ' ');
  end loop;

  for w in
    select x from regexp_split_to_table(btrim(qn), ' ') x
    where char_length(x) >= 2
      and x <> all (array[
        -- words that say nothing about the job (already normalised)
        'in', 'at', 'for', 'the', 'and', 'of', 'an', 'or', 'to', 'with', 'job', 'jobs', 'vacancy', 'vacancies', 'position', 'role', 'work',
        'في', 'من', 'علي', 'على', 'الي', 'الى', 'عن', 'مع', 'او', 'و', 'وظيفه', 'وظائف', 'وظايف', 'فرصه', 'فرص', 'عمل', 'شاغر', 'شواغر'])
  loop
    -- the word, its stem, and the alias group of the stem if it has one
    -- («مهندسين» → «مهندس» → engineer/مهندس/هندسه)
    select jsonb_agg(distinct x) into alts from (
      select w as x
      union select private.search_stem(w)
      union select t.term_norm from public.search_aliases t
        where t.term_norm <> ''
          and (t.group_key in (select a.group_key from public.search_aliases a where a.term_norm = private.search_stem(w))
               or t.parent_key in (select a.group_key from public.search_aliases a where a.term_norm = private.search_stem(w)))
    ) s;
    out := out || jsonb_build_array(alts);
  end loop;

  if jsonb_array_length(out) = 0 then
    return null;
  end if;
  return (select jsonb_agg(e) from (select e from jsonb_array_elements(out) e limit 8) s);
end;
$$;

-- Each requirement becomes one regular expression: its alternatives joined by
-- "|". Terms of 3 letters or fewer ("hr", "uae", «فني») must be whole words, or
-- "hr" would match "three"; longer ones match inside words so «محاسب» finds
-- «محاسبين». Normalised text holds only letters, digits and spaces, but any
-- regex character is escaped anyway. Built once per query; Postgres caches the
-- compiled patterns, so per-row work is a handful of ~ matches.
create or replace function private.search_patterns(reqs jsonb)
returns text[]
language sql
immutable
parallel safe
as $$
  select array_agg(
    (select string_agg(
              case when char_length(a) <= 3 then '(^| )' || e || '( |$)' else e end, '|')
       from jsonb_array_elements_text(r) a,
            lateral (select regexp_replace(a, '([.^$*+?()\[\]{}|\\])', '\\\1', 'g') as e) x)
    order by ord)
  from jsonb_array_elements(reqs) with ordinality as t(r, ord)
  where reqs is not null;
$$;

-- Score of one job that already passed the filter: title match 4,
-- company/skills/category/location 2, description 1, +3 when the whole query
-- sits in the title. Plain SQL without SET so the planner can inline it.
create or replace function private.job_search_score(js public.job_search, pats text[], qnorm text)
returns int
language sql
immutable
parallel safe
as $$
  select coalesce((select sum(case when js.s_title ~ p then 4 when js.s_all ~ p then 2 else 1 end)
                     from unnest(pats) p), 0)::int
       + case when coalesce(qnorm, '') <> '' and strpos(js.s_title, qnorm) > 0 then 3 else 0 end;
$$;

-- Does the job pass every requirement? Each query pattern must hit the
-- searchable text or the description; each location pattern the job location.
-- " | " keeps a match from spanning the two fields ("|" never survives
-- normalisation).
create or replace function private.job_search_match(js public.job_search, pats text[], locpats text[])
returns boolean
language sql
immutable
parallel safe
as $$
  select (pats is null or (js.s_all || ' | ' || js.s_body) ~ all (pats))
     and (locpats is null or js.s_location ~ all (locpats));
$$;

revoke execute on function private.search_requirements(text) from public, anon, authenticated;
revoke execute on function private.search_patterns(jsonb) from public, anon, authenticated;
revoke execute on function private.job_search_score(public.job_search, text[], text) from public, anon, authenticated;
revoke execute on function private.job_search_match(public.job_search, text[], text[]) from public, anon, authenticated;

-- ── App entry points ─────────────────────────────────────────────────────────
-- The matcher. Only jobs the caller could see in the feed anyway: active, not
-- pulled by a moderator, demo content only for demo accounts, plus the caller's
-- own jobs. search_jobs() then joins through the normal jobs RLS as well.
create or replace function public.job_search_hits(p_query text default null, p_location text default null)
returns table (job_id uuid, score int)
language sql
stable
security definer
set search_path = public
as $$
  with r as materialized (
    select private.search_patterns(private.search_requirements(p_query)) as q,
           private.search_patterns(private.search_requirements(p_location)) as l,
           private.search_norm(left(coalesce(p_query, ''), 120)) as qn
  )
  select js.job_id, private.job_search_score(js, r.q, r.qn) as score
  from r
  join public.job_search js on private.job_search_match(js, r.q, r.l)
  join public.jobs j on j.id = js.job_id
  where (r.q is not null or r.l is not null)
    and (
      j.employer_id = auth.uid()
      or (j.status = 'active' and j.hidden_by_admin = false and private.demo_visible(j.employer_id, auth.uid()))
    );
$$;

create or replace function public.search_jobs(p_query text default null, p_location text default null)
returns setof public.jobs
language sql
stable
security invoker
set search_path = public
as $$
  select j.*
  from public.jobs j
  join public.job_search_hits(p_query, p_location) h on h.job_id = j.id
  order by h.score desc, j.is_featured desc, j.created_at desc, j.id;
$$;

revoke execute on function public.job_search_hits(text, text) from public, anon;
revoke execute on function public.search_jobs(text, text) from public, anon;
grant execute on function public.job_search_hits(text, text) to authenticated;
grant execute on function public.search_jobs(text, text) to authenticated;

comment on function public.search_jobs(text, text) is
  'Arabic/English job search for the app (B1). Ranked; chain filters and range() but not order(), which would replace the ranking.';

-- ── Website board on the same matcher ────────────────────────────────────────
create or replace function public.public_jobs(
  p_q text default null,
  p_category text default null,
  p_employment_type text default null,
  p_location_mode text default null,
  p_employer uuid default null,
  p_sort text default 'recent',
  p_location text default null,
  p_limit int default 60,
  p_offset int default 0
)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with term as materialized (
    select private.search_patterns(private.search_requirements(p_q)) as q,
           private.search_patterns(private.search_requirements(p_location)) as l,
           private.search_norm(left(coalesce(p_q, ''), 120)) as qn
  ),
  searched as (
    select r.job, r.company, coalesce(s.score, 0) as score
    from private.public_board_rows() r
    cross join term t
    left join public.job_search js on js.job_id = (r.job).id
    cross join lateral (
      select case when t.q is null and t.l is null then 0
                  when js.job_id is null then null
                  when private.job_search_match(js, t.q, t.l) then private.job_search_score(js, t.q, t.qn)
                  end as score
    ) s
    where (p_employer is null or (r.job).employer_id = p_employer)
      and s.score is not null
  ),
  filtered as (
    select * from searched s
    where (nullif(p_category, '') is null or (s.job).category = p_category)
      and (nullif(p_employment_type, '') is null or (s.job).employment_type::text = p_employment_type)
      and (nullif(p_location_mode, '') is null or (s.job).location_mode::text = p_location_mode)
  ),
  page as (
    select f.job, f.company, f.score
    from filtered f
    order by
      f.score desc,
      case when p_sort = 'featured' then (f.job).is_featured end desc nulls last,
      (f.job).created_at desc,
      (f.job).id
    limit least(greatest(coalesce(p_limit, 60), 1), 100)
    offset greatest(coalesce(p_offset, 0), 0)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'items', coalesce(
      (select jsonb_agg(private.public_job_card(pg.job, pg.company)
                        order by pg.score desc,
                                 case when p_sort = 'featured' then (pg.job).is_featured end desc nulls last,
                                 (pg.job).created_at desc, (pg.job).id)
       from page pg),
      '[]'::jsonb),
    'facets', jsonb_build_object(
      'categories', coalesce(
        (select jsonb_agg(jsonb_build_object('name', c.name, 'count', c.n) order by c.n desc, c.name)
         from (select (s.job).category as name, count(*) as n from searched s
               where (s.job).category is not null group by 1) c),
        '[]'::jsonb),
      'employment_types', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select (s.job).employment_type::text as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb),
      'location_modes', coalesce(
        (select jsonb_agg(jsonb_build_object('value', c.value, 'count', c.n) order by c.n desc, c.value)
         from (select (s.job).location_mode::text as value, count(*) as n from searched s group by 1) c),
        '[]'::jsonb)
    )
  );
$$;
revoke execute on function public.public_jobs(text, text, text, text, uuid, text, text, int, int) from public;
grant execute on function public.public_jobs(text, text, text, text, uuid, text, text, int, int) to anon, authenticated;

-- ── Seed aliases ─────────────────────────────────────────────────────────────
-- Places: countries carry their cities as children (parent_key).
insert into public.search_aliases (group_key, parent_key, kind, term) values
  ('uae', null, 'place', 'United Arab Emirates'), ('uae', null, 'place', 'UAE'), ('uae', null, 'place', 'Emirates'),
  ('uae', null, 'place', 'الإمارات'), ('uae', null, 'place', 'الإمارات العربية المتحدة'),
  ('dubai', 'uae', 'place', 'Dubai'), ('dubai', 'uae', 'place', 'Dubayy'), ('dubai', 'uae', 'place', 'دبي'),
  ('abudhabi', 'uae', 'place', 'Abu Dhabi'), ('abudhabi', 'uae', 'place', 'AbuDhabi'), ('abudhabi', 'uae', 'place', 'أبوظبي'), ('abudhabi', 'uae', 'place', 'أبو ظبي'),
  ('sharjah', 'uae', 'place', 'Sharjah'), ('sharjah', 'uae', 'place', 'الشارقة'),
  ('ajman', 'uae', 'place', 'Ajman'), ('ajman', 'uae', 'place', 'عجمان'),
  ('rak', 'uae', 'place', 'Ras Al Khaimah'), ('rak', 'uae', 'place', 'RAK'), ('rak', 'uae', 'place', 'رأس الخيمة'),
  ('fujairah', 'uae', 'place', 'Fujairah'), ('fujairah', 'uae', 'place', 'الفجيرة'),
  ('uaq', 'uae', 'place', 'Umm Al Quwain'), ('uaq', 'uae', 'place', 'أم القيوين'),
  ('alain', 'uae', 'place', 'Al Ain'), ('alain', 'uae', 'place', 'العين'),
  ('ksa', null, 'place', 'Saudi Arabia'), ('ksa', null, 'place', 'Saudi'), ('ksa', null, 'place', 'KSA'),
  ('ksa', null, 'place', 'السعودية'), ('ksa', null, 'place', 'المملكة العربية السعودية'),
  ('riyadh', 'ksa', 'place', 'Riyadh'), ('riyadh', 'ksa', 'place', 'الرياض'),
  ('jeddah', 'ksa', 'place', 'Jeddah'), ('jeddah', 'ksa', 'place', 'Jedda'), ('jeddah', 'ksa', 'place', 'جدة'),
  ('dammam', 'ksa', 'place', 'Dammam'), ('dammam', 'ksa', 'place', 'الدمام'),
  ('khobar', 'ksa', 'place', 'Khobar'), ('khobar', 'ksa', 'place', 'Al Khobar'), ('khobar', 'ksa', 'place', 'الخبر'),
  ('makkah', 'ksa', 'place', 'Makkah'), ('makkah', 'ksa', 'place', 'Mecca'), ('makkah', 'ksa', 'place', 'مكة'),
  ('madinah', 'ksa', 'place', 'Madinah'), ('madinah', 'ksa', 'place', 'Medina'), ('madinah', 'ksa', 'place', 'المدينة المنورة'),
  ('qatar', null, 'place', 'Qatar'), ('qatar', null, 'place', 'قطر'),
  ('doha', 'qatar', 'place', 'Doha'), ('doha', 'qatar', 'place', 'الدوحة'),
  ('kuwait', null, 'place', 'Kuwait'), ('kuwait', null, 'place', 'الكويت'),
  ('bahrain', null, 'place', 'Bahrain'), ('bahrain', null, 'place', 'البحرين'),
  ('manama', 'bahrain', 'place', 'Manama'), ('manama', 'bahrain', 'place', 'المنامة'),
  ('oman', null, 'place', 'Oman'), ('oman', null, 'place', 'سلطنة عمان'),
  ('muscat', 'oman', 'place', 'Muscat'), ('muscat', 'oman', 'place', 'مسقط'),
  ('syria', null, 'place', 'Syria'), ('syria', null, 'place', 'سوريا'), ('syria', null, 'place', 'سورية'),
  ('damascus', 'syria', 'place', 'Damascus'), ('damascus', 'syria', 'place', 'دمشق'),
  ('aleppo', 'syria', 'place', 'Aleppo'), ('aleppo', 'syria', 'place', 'حلب'),
  ('homs', 'syria', 'place', 'Homs'), ('homs', 'syria', 'place', 'حمص'),
  ('latakia', 'syria', 'place', 'Latakia'), ('latakia', 'syria', 'place', 'اللاذقية'),
  ('jordan', null, 'place', 'Jordan'), ('jordan', null, 'place', 'الأردن')
on conflict (group_key, term) do nothing;

-- Job titles (first list; Sherehan reviews the Arabic, Q8). Specific phrases win
-- over generic words because phrases are matched longest first.
insert into public.search_aliases (group_key, kind, term)
select g, 'title', t from (values
  ('accountant', 'Accountant'), ('accountant', 'Accounting'), ('accountant', 'محاسب'), ('accountant', 'محاسبة'),
  ('auditor', 'Auditor'), ('auditor', 'Audit'), ('auditor', 'مدقق حسابات'), ('auditor', 'مدقق'), ('auditor', 'تدقيق'),
  ('fin_analyst', 'Financial Analyst'), ('fin_analyst', 'محلل مالي'),
  ('fin_manager', 'Finance Manager'), ('fin_manager', 'مدير مالي'),
  ('cfo', 'CFO'), ('cfo', 'Chief Financial Officer'), ('cfo', 'المدير المالي التنفيذي'),
  ('hr_manager', 'HR Manager'), ('hr_manager', 'Human Resources Manager'), ('hr_manager', 'مدير الموارد البشرية'), ('hr_manager', 'مدير موارد بشرية'),
  ('hr', 'HR'), ('hr', 'Human Resources'), ('hr', 'الموارد البشرية'), ('hr', 'موارد بشرية'),
  ('chro', 'CHRO'), ('chro', 'Chief Human Resources Officer'), ('chro', 'الرئيس التنفيذي للموارد البشرية'),
  ('recruiter', 'Recruiter'), ('recruiter', 'Talent Acquisition'), ('recruiter', 'مسؤول توظيف'), ('recruiter', 'أخصائي توظيف'),
  ('sales_manager', 'Sales Manager'), ('sales_manager', 'مدير مبيعات'),
  ('sales', 'Sales'), ('sales', 'مبيعات'),
  ('marketing_manager', 'Marketing Manager'), ('marketing_manager', 'مدير تسويق'),
  ('marketing', 'Marketing'), ('marketing', 'تسويق'),
  ('digital_marketing', 'Digital Marketing'), ('digital_marketing', 'تسويق رقمي'),
  ('software', 'Software Engineer'), ('software', 'Software Developer'), ('software', 'Developer'), ('software', 'Programmer'),
  ('software', 'مطور برمجيات'), ('software', 'مبرمج'), ('software', 'مهندس برمجيات'), ('software', 'مطور'),
  ('web_dev', 'Web Developer'), ('web_dev', 'مطور ويب'),
  ('data_analyst', 'Data Analyst'), ('data_analyst', 'محلل بيانات'),
  ('data_scientist', 'Data Scientist'), ('data_scientist', 'عالم بيانات'),
  ('project_manager', 'Project Manager'), ('project_manager', 'مدير مشروع'), ('project_manager', 'مدير مشاريع'),
  ('civil_eng', 'Civil Engineer'), ('civil_eng', 'مهندس مدني'),
  ('mech_eng', 'Mechanical Engineer'), ('mech_eng', 'مهندس ميكانيكي'),
  ('elec_eng', 'Electrical Engineer'), ('elec_eng', 'مهندس كهربائي'),
  ('petro_eng', 'Petroleum Engineer'), ('petro_eng', 'مهندس بترول'),
  ('qs', 'Quantity Surveyor'), ('qs', 'مهندس حصر كميات'), ('qs', 'حصر كميات'),
  ('network_eng', 'Network Engineer'), ('network_eng', 'مهندس شبكات'),
  ('engineer', 'Engineer'), ('engineer', 'Engineering'), ('engineer', 'مهندس'), ('engineer', 'هندسة'),
  ('architect', 'Architect'), ('architect', 'مهندس معماري'), ('architect', 'معماري'),
  ('graphic_designer', 'Graphic Designer'), ('graphic_designer', 'مصمم جرافيك'),
  ('designer', 'Designer'), ('designer', 'مصمم'),
  ('teacher', 'Teacher'), ('teacher', 'مدرس'), ('teacher', 'معلم'),
  ('nurse', 'Nurse'), ('nurse', 'ممرض'), ('nurse', 'ممرضة'),
  ('doctor', 'Doctor'), ('doctor', 'Physician'), ('doctor', 'طبيب'),
  ('pharmacist', 'Pharmacist'), ('pharmacist', 'صيدلي'),
  ('receptionist', 'Receptionist'), ('receptionist', 'موظف استقبال'), ('receptionist', 'استقبال'),
  ('secretary', 'Secretary'), ('secretary', 'سكرتير'), ('secretary', 'سكرتيرة'),
  ('admin_assistant', 'Administrative Assistant'), ('admin_assistant', 'Admin Assistant'), ('admin_assistant', 'مساعد إداري'),
  ('office_manager', 'Office Manager'), ('office_manager', 'مدير مكتب'),
  ('customer_service', 'Customer Service'), ('customer_service', 'خدمة العملاء'),
  ('call_center', 'Call Center'), ('call_center', 'Call Centre'), ('call_center', 'مركز اتصال'),
  ('driver', 'Driver'), ('driver', 'سائق'),
  ('chef', 'Chef'), ('chef', 'Cook'), ('chef', 'طاهي'), ('chef', 'شيف'),
  ('waiter', 'Waiter'), ('waiter', 'Waitress'), ('waiter', 'نادل'),
  ('hospitality', 'Hospitality'), ('hospitality', 'Hotel'), ('hospitality', 'ضيافة'), ('hospitality', 'فندق'),
  ('security', 'Security Guard'), ('security', 'حارس أمن'),
  ('electrician', 'Electrician'), ('electrician', 'كهربائي'),
  ('plumber', 'Plumber'), ('plumber', 'سباك'),
  ('technician', 'Technician'), ('technician', 'فني'),
  ('it_support', 'IT Support'), ('it_support', 'Help Desk'), ('it_support', 'دعم فني'),
  ('cashier', 'Cashier'), ('cashier', 'كاشير'), ('cashier', 'أمين صندوق'),
  ('warehouse', 'Warehouse'), ('warehouse', 'Storekeeper'), ('warehouse', 'أمين مستودع'), ('warehouse', 'مستودع'),
  ('logistics', 'Logistics'), ('logistics', 'لوجستيات'),
  ('procurement', 'Procurement'), ('procurement', 'Purchasing'), ('procurement', 'مشتريات'),
  ('legal', 'Lawyer'), ('legal', 'Legal'), ('legal', 'محامي'), ('legal', 'قانوني'),
  ('manager', 'Manager'), ('manager', 'مدير')
) v(g, t)
on conflict (group_key, term) do nothing;

-- ── Backfill ─────────────────────────────────────────────────────────────────
select private.refresh_job_search(j.id) from public.jobs j;
