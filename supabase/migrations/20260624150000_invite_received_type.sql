-- New notification type for employer → seeker invites. Added in its own
-- migration so the value is committed before any later migration/runtime uses it
-- (Postgres forbids using a freshly added enum value in the same transaction).
alter type public.notification_type add value if not exists 'invite_received';
