-- AI companion matching — foundation.
-- Adds free-text "intent" that the AI parses, the structured parse result, and
-- pgvector embeddings on seekers, employers, and jobs so the weekly matcher can
-- rank by semantic similarity (embedding cosine) with the deterministic
-- jobMatchScore as a floor/tiebreaker.
--
-- NOTE: embeddings are produced by a dedicated embeddings provider (Voyage AI,
-- voyage-3 → 1024 dims). Claude has no embeddings endpoint; it only parses the
-- free text into intent_parsed. All columns are optional / opt-in, so existing
-- rows stay valid and matching is off until a user writes their intent and
-- enables the toggle.

create extension if not exists vector with schema extensions;

-- Seeker side: what the seeker is looking for.
alter table public.job_seeker_profiles
  add column ai_match_enabled boolean not null default false,
  add column intent_text text,
  add column intent_parsed jsonb,
  add column intent_embedding extensions.vector(1024),
  add column intent_parsed_at timestamptz;

-- Employer side: who the employer is looking for (candidate-matching mirror).
alter table public.employer_profiles
  add column ai_match_enabled boolean not null default false,
  add column intent_text text,
  add column intent_parsed jsonb,
  add column intent_embedding extensions.vector(1024),
  add column intent_parsed_at timestamptz;

-- Jobs get an embedding of their title+description so seeker intent can be
-- ranked against them. Refreshed whenever the job's content changes.
alter table public.jobs
  add column embedding extensions.vector(1024),
  add column embedding_updated_at timestamptz;

-- Cosine-distance ANN indexes. hnsw needs no centroid training and handles a
-- small, growing corpus well (unlike ivfflat, which degrades until reindexed).
create index job_seeker_intent_embedding_idx
  on public.job_seeker_profiles
  using hnsw (intent_embedding extensions.vector_cosine_ops);

create index employer_intent_embedding_idx
  on public.employer_profiles
  using hnsw (intent_embedding extensions.vector_cosine_ops);

create index jobs_embedding_idx
  on public.jobs
  using hnsw (embedding extensions.vector_cosine_ops);

-- Weekly digest results, one row per user per run, so the companion card has
-- history ("here's what I found for you this week") and we don't recompute.
create table public.ai_match_digests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  -- 'seeker' → matches are jobs; 'employer' → matches are candidate profiles.
  audience text not null check (audience in ('seeker', 'employer')),
  -- Ranked matches: [{ id, score, reason }]. `id` is a job id or a seeker
  -- profile_id depending on audience.
  matches jsonb not null default '[]'::jsonb,
  -- The short AI-written "here's what I found & why" blurb (Claude Opus).
  summary text,
  created_at timestamptz not null default now()
);

create index ai_match_digests_user_idx
  on public.ai_match_digests(user_id, created_at desc);

grant select on public.ai_match_digests to authenticated;

alter table public.ai_match_digests enable row level security;

-- Users read only their own digests. Inserts come from the scheduled matcher
-- running as service_role, which bypasses RLS — no insert policy for end users.
drop policy if exists "own ai match digests" on public.ai_match_digests;
create policy "own ai match digests" on public.ai_match_digests
  for select to authenticated
  using (user_id = (select auth.uid()));
