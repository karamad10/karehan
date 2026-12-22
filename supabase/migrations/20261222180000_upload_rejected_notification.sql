-- B4: a notification type for "we removed your file" (own migration: a new
-- enum value can't be used in the same transaction that adds it).
alter type public.notification_type add value if not exists 'upload_rejected';
