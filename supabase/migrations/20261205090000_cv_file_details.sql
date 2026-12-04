-- The CV card on the profile said "Your CV · PDF" for every CV. Keep the name
-- the file had on the seeker's phone and when it was uploaded, so the card can
-- say "Sahar-Kassis-CV.docx · 2 Dec 2026".
alter table public.job_seeker_profiles
  add column if not exists cv_file_name text,
  add column if not exists cv_uploaded_at timestamptz;

-- Existing CVs: the upload date is the storage object's; the original name was
-- never kept, so those cards fall back to "Your CV".
update public.job_seeker_profiles j
set cv_uploaded_at = o.updated_at
from storage.objects o
where o.bucket_id = 'cvs'
  and o.name = j.cv_url
  and j.cv_url is not null
  and j.cv_uploaded_at is null;
