alter type public.notification_type add value if not exists 'subscription_activated';
alter type public.notification_type add value if not exists 'payment_failed';
alter type public.notification_type add value if not exists 'subscription_canceled';

alter table public.notification_preferences
  add column if not exists billing_alerts boolean not null default true;
