alter table "public"."message_threads" drop constraint "message_threads_check";

alter table "public"."message_threads" drop constraint "message_threads_check1";

CREATE INDEX message_threads_employer_idx ON public.message_threads USING btree (employer_id, premium_pinned DESC, updated_at DESC);

CREATE UNIQUE INDEX message_threads_seeker_id_employer_id_job_id_key ON public.message_threads USING btree (seeker_id, employer_id, job_id);

CREATE INDEX message_threads_seeker_idx ON public.message_threads USING btree (seeker_id, premium_pinned DESC, updated_at DESC);

alter table "public"."message_threads" add constraint "message_threads_seeker_id_employer_id_job_id_key" UNIQUE using index "message_threads_seeker_id_employer_id_job_id_key";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION private.is_employer_premium(p_employer_id uuid)
 RETURNS boolean
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.subscriptions s
    where s.employer_id = p_employer_id
      and s.plan = 'pro'
      and s.status in ('active', 'trialing')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.rls_auto_enable()
 RETURNS event_trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.email_application_submitted()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  fn_url text := current_setting('app.send_email_url', true);
  fn_key text := current_setting('app.send_email_key', true);
  seeker_email text; jt text; cn text;
begin
  if new.is_external then
    return new;
  end if;
  if fn_url is null or fn_url = '' or fn_key is null or fn_key = '' then
    return new;
  end if;

  select p.email into seeker_email from public.profiles p where p.id = new.seeker_id;
  select j.title, ep.company_name into jt, cn
    from public.jobs j
    left join public.employer_profiles ep on ep.profile_id = j.employer_id
    where j.id = new.job_id;

  if seeker_email is null then
    return new;
  end if;

  perform net.http_post(
    url := fn_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || fn_key,
      'x-send-email-secret', fn_key),
    body := jsonb_build_object(
      'to', seeker_email,
      'subject', 'Application submitted' || coalesce(' — ' || jt, ''),
      'html',
        '<p>Your application' || coalesce(' for <strong>' || jt || '</strong>', '') ||
        coalesce(' at ' || cn, '') ||
        ' has been submitted.</p><p>You can track its status in the TalentSouq app.</p>')
  );
  return new;
end; $function$
;

CREATE OR REPLACE FUNCTION public.follow_list(p_user uuid, p_following boolean)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', pr.id, 'full_name', pr.full_name, 'avatar_url', pr.avatar_url,
    'role', pr.role, 'headline', sp.headline
  ) order by f.created_at desc), '[]'::jsonb)
  from public.follows f
  join public.profiles pr on pr.id = case when p_following then f.following_id else f.follower_id end
  left join public.job_seeker_profiles sp on sp.profile_id = pr.id
  where case when p_following then f.follower_id else f.following_id end = p_user;
$function$
;

CREATE OR REPLACE FUNCTION public.public_profile(p_user uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'id', p.id, 'full_name', p.full_name, 'avatar_url', p.avatar_url, 'role', p.role,
    'headline', sp.headline, 'bio', sp.bio, 'location', sp.location,
    'company_name', ep.company_name, 'industry', ep.industry,
    'follower_count', (select count(*) from public.follows f where f.following_id = p.id),
    'following_count', (select count(*) from public.follows f where f.follower_id = p.id),
    'is_following', exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = p.id),
    'is_self', p.id = auth.uid(),
    'skills', coalesce((select jsonb_agg(s.name order by s.name) from public.job_seeker_skills jss join public.skills s on s.id = jss.skill_id where jss.profile_id = p.id), '[]'::jsonb),
    'experience', coalesce((select jsonb_agg(jsonb_build_object('title', w.title, 'company', w.company, 'start_date', w.start_date, 'end_date', w.end_date, 'is_current', w.is_current) order by w.start_date desc) from public.work_experience w where w.profile_id = p.id), '[]'::jsonb)
  )
  from public.profiles p
  left join public.job_seeker_profiles sp on sp.profile_id = p.id
  left join public.employer_profiles ep on ep.profile_id = p.id
  where p.id = p_user;
$function$
;

CREATE OR REPLACE FUNCTION public.set_post_author_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  p public.profiles%rowtype;
begin
  select * into p from public.profiles where id = new.author_id;

  if p.id is null then
    raise exception 'post author profile not found';
  end if;

  new.author_role = p.role;
  new.author_name = p.full_name;
  new.author_avatar_url = p.avatar_url;

  return new;
end;
$function$
;


