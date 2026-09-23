-- Adds the notification type the quota-threshold warnings use.
--
-- Deliberately its own migration. `alter type ... add value` is allowed inside a
-- transaction on PG12+, but the new label cannot be *used* in the same
-- transaction that adds it. Keeping it separate means the next migration — which
-- creates a function that inserts rows of this type — applies cleanly.

alter type public.notification_type add value if not exists 'quota_warning';
