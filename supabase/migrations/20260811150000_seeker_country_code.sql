-- Structured country for seekers (audit #1). `location` was free text holding a
-- city (e.g. "Dubai"); we keep it as the CITY and add `country_code` (ISO
-- 3166-1 alpha-2) for the country, set from a searchable dropdown going forward.
alter table public.job_seeker_profiles
  add column if not exists country_code text
    check (country_code is null or country_code ~ '^[A-Z]{2}$');

-- Best-effort backfill for the common MENA values this app sees. Non-destructive:
-- `location` (the city) is left untouched; only country_code is derived. Anything
-- not matched here stays null for manual review (see the exceptions query below).
-- lower(trim(...)) so "Dubai", " dubai " etc. all match.
update public.job_seeker_profiles set country_code = case lower(trim(location))
  when 'dubai' then 'AE' when 'abu dhabi' then 'AE' when 'sharjah' then 'AE'
  when 'ajman' then 'AE' when 'united arab emirates' then 'AE' when 'uae' then 'AE'
  when 'الإمارات' then 'AE' when 'دبي' then 'AE' when 'أبو ظبي' then 'AE'
  when 'cairo' then 'EG' when 'alexandria' then 'EG' when 'egypt' then 'EG'
  when 'مصر' then 'EG' when 'القاهرة' then 'EG'
  when 'riyadh' then 'SA' when 'jeddah' then 'SA' when 'dammam' then 'SA'
  when 'saudi arabia' then 'SA' when 'ksa' then 'SA' when 'السعودية' then 'SA' when 'الرياض' then 'SA'
  when 'doha' then 'QA' when 'qatar' then 'QA' when 'قطر' then 'QA'
  when 'kuwait' then 'KW' when 'kuwait city' then 'KW' when 'الكويت' then 'KW'
  when 'manama' then 'BH' when 'bahrain' then 'BH' when 'البحرين' then 'BH'
  when 'muscat' then 'OM' when 'oman' then 'OM' when 'عمان' then 'OM'
  when 'amman' then 'JO' when 'jordan' then 'JO' when 'الأردن' then 'JO'
  when 'beirut' then 'LB' when 'lebanon' then 'LB' when 'لبنان' then 'LB'
  else null end
where location is not null and country_code is null;

-- Exceptions report — rows still needing a country (run manually before sign-off):
--   select profile_id, location from public.job_seeker_profiles
--   where location is not null and location <> '' and country_code is null;
