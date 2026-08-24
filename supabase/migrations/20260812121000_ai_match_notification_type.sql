-- Add the ai_match notification type. Kept in its own migration so the new enum
-- value is committed before the weekly matcher inserts notifications with it
-- (same pattern as 20260616094000_job_alert_type.sql).
alter type public.notification_type add value if not exists 'ai_match';
