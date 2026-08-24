-- Server-side E.164 enforcement for phone numbers (audit #3). The client
-- PhoneInput always stores +<countrycode><number>; this guarantees it on the
-- API too. Enforced via a trigger that validates ONLY when the value actually
-- changes, so legacy non-E.164 rows can still be edited (e.g. updating a
-- headline) without being rejected — they only need fixing when the phone
-- itself is touched.
create or replace function public.enforce_seeker_phone_e164()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.phone is not null
     and (tg_op = 'INSERT' or new.phone is distinct from old.phone)
     and new.phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'phone must be in E.164 format, e.g. +971501234567';
  end if;
  return new;
end; $$;

create trigger seeker_phone_e164
  before insert or update on public.job_seeker_profiles
  for each row execute function public.enforce_seeker_phone_e164();

create or replace function public.enforce_employer_phone_e164()
returns trigger language plpgsql security invoker set search_path = public as $$
begin
  if new.contact_phone is not null
     and (tg_op = 'INSERT' or new.contact_phone is distinct from old.contact_phone)
     and new.contact_phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'contact_phone must be in E.164 format, e.g. +971501234567';
  end if;
  return new;
end; $$;

create trigger employer_phone_e164
  before insert or update on public.employer_profiles
  for each row execute function public.enforce_employer_phone_e164();
