create table public.subscriptions (
  employer_id uuid primary key references public.employer_profiles(profile_id) on delete cascade,
  stripe_customer_id text,
  stripe_subscription_id text,
  plan text not null default 'free',
  status text not null default 'free',
  billing_cycle text,
  current_period_end timestamptz,
  cancel_at_period_end boolean not null default false,
  trial_ends_at timestamptz,
  updated_at timestamptz not null default now()
);
create index subscriptions_customer_idx on public.subscriptions(stripe_customer_id);

alter table public.subscriptions enable row level security;
-- Owner may read only. No insert/update/delete policy => clients cannot write;
-- the stripe-webhook Edge Function uses the service role, which bypasses RLS.
create policy "own subscription read" on public.subscriptions
  for select to authenticated using (employer_id = auth.uid());
