# Load test

Launch-week traffic against a launch-size copy, on this machine. Results and what
they mean: Notion, "B9 · Load and performance test".

```bash
scripts/e2e.sh up
tools/load-test/run.sh seed          # 20,000 seekers, 10,000 jobs (or: seed 1000)
tools/load-test/run.sh run 1         # 1× launch week
tools/load-test/run.sh run 3         # 3×
DB_CPUS=4 tools/load-test/run.sh run 1   # what a bigger database would do
scripts/e2e.sh reset                 # back to the normal test data
```

1× is 500 people opening a screen every 10 seconds, 50 searches a second,
20 applications, 60 messages, 60 sign-ins and 5 AI drafts (fake AI) a minute.

- The database gets 2 processors and 1 GB, like Supabase Micro. On Supabase the API
  shares those; here it doesn't, so real capacity is lower than what this shows.
- `seed.sql` and `run.sh` only touch the local containers.
- `k6.js` with `PROD=1` sends 5 read-only public requests a second and nothing else.
  Ask Karam before pointing it at production, and keep it under 2 minutes.
