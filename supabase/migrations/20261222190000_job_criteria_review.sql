-- B5 follow-up (Q6): jobs that set or mention a protected criterion wait for
-- an admin to look at them. The employer already sees a warning in the app;
-- this puts the same jobs on a review list in the admin site (Jobs › To review).
--
-- The patterns mirror CRITERIA / NOT_CRITERIA in supabase/functions/_shared/ai-guard.ts
-- (\b becomes \y in Postgres). supabase/tests/job-criteria-review.integration.test.ts
-- runs both on the same sentences, so a change to one without the other fails CI.

create table private.criteria_patterns (
  criterion text not null,
  pattern text not null
);
revoke all on private.criteria_patterns from public, anon, authenticated;

insert into private.criteria_patterns (criterion, pattern) values
    ('gender', $re$\y(males?|females?|men only|women only|male candidates?|female candidates?|gentlemen|ladies)\y$re$),
    ('gender', $re$\y(gender|sex)\s*(:|preference|requirement|required)$re$),
    ('gender', $re$\y(he|she) (must|should) be\y$re$),
    ('gender', $re$(ذكر|ذكور|أنثى|انثى|إناث|اناث|للرجال فقط|للنساء فقط|الجنس)$re$),
    ('age', $re$\y(under|below|over|above|not older than|no older than|maximum|max|minimum|min)\s+(the\s+)?age\y$re$),
    ('age', $re$\yage[d]?\s*(:|limit|between|range|requirement|under|below|over|\d)$re$),
    ('age', $re$\y(under|below|over|above)\s+\d{2}\s*(years old|yrs old|y\/o)\y$re$),
    ('age', $re$\y\d{2}\s*[-–to]+\s*\d{2}\s*years old\y$re$),
    ('age', $re$\y(young|youthful|recent graduates? only|digital natives?)\y$re$),
    ('age', $re$(العمر|السن|لا يزيد عمره|لا يتجاوز عمر|شاب|شابة|سنة كحد أقصى للعمر)$re$),
    ('nationality', $re$\ynationals\y$re$),
    ('nationality', $re$\ynational\s+(only|candidates?|applicants?|preferred)\y$re$),
    ('nationality', $re$\ynationality\y$re$),
    ('nationality', $re$\y(emirati|saudi|kuwaiti|qatari|omani|bahraini|indian|pakistani|filipino|egyptian|jordanian|lebanese|syrian|british|american|european|arab|western)s?\s+(only|candidates?|applicants?|nationals?|preferred|required|passport)\y$re$),
    ('nationality', $re$\y(gcc|uae|saudi|ksa)\s+nationals?\y$re$),
    ('nationality', $re$\ynative\s+(english|arabic)\s+speaker\y$re$),
    ('nationality', $re$(الجنسية|مواطن|مواطنين|مواطنون|مواطنة)$re$),
    ('religion', $re$\y(muslim|christian|hindu|jewish|buddhist|religion|religious)\y$re$),
    ('religion', $re$(مسلم|مسيحي|الديانة|الدين)$re$),
    ('marital_status', $re$\y(married|unmarried|divorced|marital status|family status)\y$re$),
    ('marital_status', $re$\y(single|bachelor)s?\s+(only|candidates?|applicants?|preferred|status)\y$re$),
    ('marital_status', $re$\ymust be single\y$re$),
    ('marital_status', $re$(أعزب|عزباء|متزوج|متزوجة|الحالة الاجتماعية)$re$),
    ('pregnancy', $re$\y(pregnan\w*|maternity status)\y$re$),
    ('pregnancy', $re$(حامل|الحمل)$re$),
    ('ethnicity', $re$\y(race|racial|ethnicity|ethnic|skin colou?r|fair[- ]skinned|caucasian)\y$re$),
    ('ethnicity', $re$(العرق|لون البشرة)$re$),
    ('disability', $re$\y(disabilit\w*|able[- ]bodied|no health (issues|problems)|medically fit|physically fit)\y$re$),
    ('disability', $re$(إعاقة|اعاقة|سليم البنية|خالٍ من الأمراض|خال من الأمراض)$re$),
    ('photo', $re$\y(photo|photograph|picture|headshot)\s*(required|attached|must|with (your )?(cv|application))$re$),
    ('photo', $re$\y(attach|include|send)\s+(a\s+)?(recent\s+)?(photo|photograph|picture|headshot)\y$re$),
    ('photo', $re$(صورة شخصية|أرفق صورة|ارفاق صورة)$re$);

-- Phrases that look like a criterion but aren't (single sign-on, national bank, average…).
create or replace function private.protected_criteria(p_text text)
returns text[]
language sql
stable
security definer
set search_path = ''
as $fn$
  with t as (
    select regexp_replace(coalesce(p_text, ''), $re$\y(single sign[- ]on|single source of truth|single[- ]page|married to the (vision|mission)|nationals? (bank|grid|holiday|day|team|league|insurance)|international|young (company|team|startup|brand)|ladies'? (wear|fashion|salon|section)|men'?s (wear|fashion|section)|pre[- ]?age|average|agency|manage|stage|usage|package|page|wage)\y$re$, ' ', 'gi') as body
  )
  select coalesce(array_agg(distinct c.criterion order by c.criterion), '{}')
  from private.criteria_patterns c, t
  where t.body ~* c.pattern;
$fn$;
revoke all on function private.protected_criteria(text) from public, anon, authenticated;
grant execute on function private.protected_criteria(text) to service_role;

alter table public.jobs
  add column criteria_flags text[] not null default '{}',
  add column criteria_reviewed_at timestamptz,
  add column criteria_reviewed_by uuid;

comment on column public.jobs.criteria_flags is
  'Protected criteria this job sets or mentions (gender, nationality, age…). Non-empty and not reviewed = on the admin review list.';

-- Recomputes the flags on every write. New flags put the job back on the list;
-- only the service role (admin site) may mark a job reviewed.
create or replace function private.flag_job_criteria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_flags text[];
begin
  v_flags := private.protected_criteria(concat_ws(E'\n', new.title, new.title_ar, new.description, new.description_ar, new.designation));
  if new.gender_preference is not null and new.gender_preference::text <> 'prefer_not_to_say' then
    v_flags := array_append(v_flags, 'gender');
  end if;
  if coalesce(btrim(new.nationality_requirement), '') <> '' then
    v_flags := array_append(v_flags, 'nationality');
  end if;
  select coalesce(array_agg(distinct f order by f), '{}') into v_flags from unnest(v_flags) f;
  new.criteria_flags := v_flags;

  -- Who is really calling: this function runs as its owner, so current_user
  -- can't tell. App users arrive through the API with an authenticated/anon
  -- JWT; the admin site uses the service role; migrations have no JWT.
  if coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.criteria_reviewed_at := null;
      new.criteria_reviewed_by := null;
    else
      new.criteria_reviewed_at := old.criteria_reviewed_at;
      new.criteria_reviewed_by := old.criteria_reviewed_by;
    end if;
  end if;
  -- Something new to look at: back on the list.
  if tg_op = 'UPDATE' and not (v_flags <@ old.criteria_flags) then
    new.criteria_reviewed_at := null;
    new.criteria_reviewed_by := null;
  end if;
  return new;
end;
$fn$;
revoke all on function private.flag_job_criteria() from public, anon, authenticated;

create trigger jobs_flag_criteria
  before insert or update on public.jobs
  for each row execute function private.flag_job_criteria();

create index jobs_criteria_review_idx on public.jobs (created_at desc)
  where criteria_flags <> '{}' and criteria_reviewed_at is null;

-- Audit log (B3): who marked which job reviewed.
create or replace function private.audit_job_criteria_review()
returns trigger
language plpgsql
security definer
set search_path = ''
as $fn$
begin
  if new.criteria_reviewed_at is not null and old.criteria_reviewed_at is null then
    perform private.audit('job.criteria_reviewed', 'job', new.id::text,
      null, jsonb_build_object('criteria', new.criteria_flags));
  end if;
  return new;
end;
$fn$;
revoke all on function private.audit_job_criteria_review() from public, anon, authenticated;

create trigger audit_job_criteria_review
  after update of criteria_reviewed_at on public.jobs
  for each row execute function private.audit_job_criteria_review();

-- Flag the jobs that already exist. The plan-limit check and updated_at stay
-- out of it: this is bookkeeping, not an edit, and an employer over a
-- downgraded plan's limit must not make the migration fail.
alter table public.jobs disable trigger jobs_enforce_plan_limits;
alter table public.jobs disable trigger jobs_set_updated_at;
update public.jobs set criteria_flags = criteria_flags;
alter table public.jobs enable trigger jobs_enforce_plan_limits;
alter table public.jobs enable trigger jobs_set_updated_at;
