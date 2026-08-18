# AI Job Companion — architecture & deploy runbook

An "AI companion" that matches seekers to jobs and employers to candidates. A
user writes a free-text **scribble** ("what I'm looking for"); Claude parses it
into structured intent, Voyage embeds it, and a weekly job ranks new matches by
semantic similarity and delivers a digest through the existing push pipeline.

Also ships a Naukrigulf-style **profile completeness nudge** (feature 1).

---

## Architecture

```
Seeker/employer writes intent  ──save──►  ai-parse-intent (Edge Fn)
                                            • Claude Haiku → structured MatchIntent
                                            • Voyage voyage-3 → 1024-dim embedding
                                            • stored on job_seeker_profiles / employer_profiles
                                                    │
jobs insert/update ──trigger──► ai-embed-job (Edge Fn)  → jobs.embedding (Voyage)
                                                    │
pg_cron (Mon 07:00 UTC) ──► ai-weekly-match (Edge Fn)
   • rank via RPCs (pgvector cosine + hnsw index)
   • Claude Opus writes the digest blurb (deterministic fallback)
   • insert ai_match_digests row + `ai_match` notification
                                                    │
                        existing notifications → Expo Push → in-app MatchesScreen
```

**Providers.** Claude parses intent and writes digests (Anthropic). Claude has
no embeddings endpoint — embeddings come from **Voyage AI** (`voyage-3`, 1024-dim).

**Everything is opt-in.** Matching only runs for users who wrote an intent and
enabled the toggle; it respects the existing `job_alerts` / push preferences.

---

## Pieces

| Layer | Files |
|---|---|
| Migrations | `20260812120000_ai_matching_foundation.sql` (pgvector, intent/embedding columns, `ai_match_digests`, hnsw indexes), `…121000_ai_match_notification_type.sql`, `…122000_ai_match_ranking.sql` (ranking RPCs + weekly cron), `…123000_ai_embed_job_trigger.sql`, `…124000_ai_invoke_auth.sql` (DB→function auth) |
| Edge Functions | `ai-parse-intent`, `ai-embed-job`, `ai-weekly-match`, `ai-profile-assist` |
| Shared fn helpers | `supabase/functions/_shared/` — `http.ts` (CORS + JSON responder), `supabase.ts` (`adminClient`, `userIdFromRequest`), `ai.ts` (`callClaude`, `embed`). All AI functions import these instead of re-implementing provider calls. |
| Shared | `packages/shared/src/match-intent.ts` (schemas), `completeness.ts` (`pendingSections`) |
| Mobile | `src/profile/AiMatchCard.tsx`, `src/profile/ProfileNudgeCard.tsx`, `src/matches/*`, `app/(seeker|employer)/matches.tsx` |

---

## Secrets & settings

**Function secrets** (`supabase secrets set …`):

| Name | Purpose |
|---|---|
| `ANTHROPIC_API_KEY` | Claude — intent parsing (Haiku) + digest (Opus) |
| `VOYAGEAI_API_KEY` | Voyage — embeddings |
| `AI_MATCH_SECRET`, `AI_EMBED_SECRET` | **Optional.** Extra header factor; not required (see auth below). Leave unset. |

`SUPABASE_URL` / `SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` are injected
automatically.

**DB settings** (stored in **Vault**, read via `public.app_setting()`):

| Setting | Value |
|---|---|
| `app.ai_match_url` | the `ai-weekly-match` function URL |
| `app.ai_match_key` | the project **service-role key** |
| `app.ai_embed_url` | the `ai-embed-job` function URL |
| `app.ai_embed_key` | the project **service-role key** |

`alter database postgres set "app.*"` no longer works on hosted Supabase — the
`postgres` role isn't superuser and it fails with `42501: permission denied to
set parameter`. Create them as Vault secrets instead (SQL editor):

```sql
select vault.create_secret('https://<ref>.supabase.co/functions/v1/ai-weekly-match', 'app.ai_match_url');
select vault.create_secret('<service-role key>', 'app.ai_match_key');
select vault.create_secret('https://<ref>.supabase.co/functions/v1/ai-embed-job', 'app.ai_embed_url');
select vault.create_secret('<service-role key>', 'app.ai_embed_key');
```

`app_setting()` falls back to the legacy GUC when no Vault secret exists, so the
already-configured `app.send_push_*` are unaffected.

**Auth model.** The DB calls the functions with `Authorization: Bearer <app.*_key>`
(the service-role key), which the Functions gateway verifies — identical to
`invoke_send_push`. No `verify_jwt = false`, no custom secret required.

---

## Deploy (hosted project)

```sh
# 1. Migrations
supabase db push

# 2. Function secrets (skip AI_*_SECRET)
supabase secrets set ANTHROPIC_API_KEY=sk-ant-… VOYAGEAI_API_KEY=pa-…

# 3. DB settings — create the four Vault secrets (see "DB settings" above);
#    ALTER DATABASE ... SET "app.*" is rejected on hosted Supabase.

# 4. Deploy functions
supabase functions deploy ai-parse-intent ai-embed-job ai-weekly-match

# 5. One-time: embed existing active jobs
curl -X POST "<ai-embed-job URL>" \
  -H "Authorization: Bearer <service-role key>" \
  -H "Content-Type: application/json" \
  -d '{"backfill":true}'
```

New/edited jobs embed automatically via the `jobs_invoke_embed` trigger. The
weekly matcher runs Mondays 07:00 UTC (`cron.job` name `ai-weekly-match`).

---

## Local dev / testing

```sh
supabase start
supabase db reset                       # applies all migrations
# put ANTHROPIC_API_KEY + VOYAGEAI_API_KEY in supabase/functions/.env (gitignored)
supabase functions serve --env-file supabase/functions/.env
```

> ⚠️ **Local grant gap.** Local Supabase under-grants the API roles (deny-by-default
> table privileges; a local-only artifact — hosted grants the API roles full access
> with RLS governing rows). To exercise the functions locally, replicate hosted grants:
> ```sql
> grant select, insert, update, delete on all tables in schema public
>   to authenticated, service_role;
> ```
> Run this in the local DB only — do **not** add it to a migration.

Smoke test: create a seeker, `POST /functions/v1/ai-parse-intent`
`{"audience":"seeker","intentText":"…"}` with the user's JWT, then check
`select intent_parsed, intent_embedding is not null from job_seeker_profiles`.
For ranking: insert + `ai-embed-job` a job, then
`select * from ai_match_jobs_for_seeker('<seeker-id>', 5)`.

---

## Regenerating `database.types.ts`

⚠️ **Do not blindly full-regenerate.** The current local CLI emits a stricter
gen style that diverges from the committed file (reorders tables, makes
`posts.author_role` required though a trigger fills it → breaks `usePosts.ts`).
The AI columns (`intent_*`, `ai_match_enabled`, `embedding*`) and the
`ai_match_digests` table are maintained **by hand** in the committed types file.
If you regenerate, reconcile `author_role` optionality and table ordering.

---

## v1 limitations / future work

- **Employer→candidate matching** ranks the employer's intent embedding against
  each seeker's *intent* embedding (both describe the role). A dedicated seeker
  **profile** embedding (headline + bio + skills) would match "who they are"
  rather than "what they want" — a natural next improvement.
- Ranking is pure embedding cosine; the deterministic `jobMatchScore`
  (skills overlap + location) can be folded in as a re-rank/tiebreaker.
