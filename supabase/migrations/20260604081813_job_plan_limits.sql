create or replace function public.enforce_job_plan_limits()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  eff_plan text;
  active_count int;
begin
  select case when s.status in ('trialing','active') then 'pro' else 'free' end
    into eff_plan
    from public.subscriptions s
    where s.employer_id = new.employer_id;
  if eff_plan is null then
    eff_plan := 'free';
  end if;

  if eff_plan = 'free' then
    if new.is_featured then
      raise exception 'Featured listings require a Pro subscription';
    end if;
    if new.status = 'active' then
      select count(*) into active_count
        from public.jobs
        where employer_id = new.employer_id and status = 'active' and id <> new.id;
      if active_count >= 2 then
        raise exception 'Free plan allows up to 2 active jobs';
      end if;
    end if;
  end if;
  return new;
end; $$;

create trigger jobs_enforce_plan_limits
  before insert or update on public.jobs
  for each row execute function public.enforce_job_plan_limits();
