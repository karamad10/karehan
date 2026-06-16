-- Add the job_alert notification type. Kept in its own migration so the new
-- enum value is committed before the saved_searches trigger uses it.
alter type public.notification_type add value if not exists 'job_alert';
