-- Localized job content (audit #14): employers can provide Arabic title and
-- description alongside the base (English) fields. Nullable — falls back to the
-- base field when a translation isn't supplied.
alter table public.jobs
  add column if not exists title_ar text,
  add column if not exists description_ar text;
