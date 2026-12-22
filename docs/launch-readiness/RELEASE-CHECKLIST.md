# Release checklist

Two kinds of mobile release:

- **OTA update.** JavaScript and images only. Reaches phones in minutes, no store review.
- **Store build.** Needed for anything native: a new package with native code,
  app.json changes (permissions, plugins, icons, splash, version), Expo SDK
  upgrades. Goes through App Store and Google Play review.

If you're not sure which you need, it's a store build.

## Before either

- [ ] The change is merged to `main` and CI is green on that commit.
- [ ] Database migrations it needs are already in production
      (`scripts/deploy.sh` with `DEPLOY_DRY_RUN=1` shows nothing pending).
- [ ] Nothing in the Notion Tasks database marks this change as "waiting for Sherehan".

## OTA update

1. `git switch main && git pull`
2. `scripts/ota.sh publish "What changed, in plain words"` (goes to 10% of users).
3. Wait about an hour. Check the Expo dashboard (Insights) and Sentry for new
   errors.
4. Fine: `scripts/ota.sh promote`. Not fine: `scripts/ota.sh rollback`
   (see RUNBOOK.md, section 3).

## Store build

1. **Bump `version` in `apps/mobile/app.json`** (e.g. `1.0.0` → `1.0.1`). Every
   store build needs a new version. The runtime version follows it, so:
   - the minimum-version switch can tell old builds from new ones, and
   - OTAs for the new build don't reach old builds that lack its native code.
2. Commit, push, wait for CI to pass on `main`.
3. Manual checks on a real phone with a preview build (10 minutes):
   - [ ] Sign up as a job seeker, confirm the email, finish onboarding.
   - [ ] Search, open a job, apply, see it under Applications.
   - [ ] Sign in as an employer, open the job's applicants, message one.
   - [ ] Push notification arrives for the message.
   - [ ] Switch the phone to Arabic: layout flips right-to-left, no English left.
   - [ ] Sign out and sign back in.
4. `scripts/deploy.sh` (applies migrations, then queues iOS and Android builds
   that submit themselves: TestFlight and the Play internal track).
5. When the builds are in TestFlight and the internal track, install them and
   repeat step 3 quickly.
6. Promote: App Store Connect → submit for review. Android: `pnpm run promote`
   moves the build from internal to closed testing; while the app is still in
   closed testing that is the release. Once Play production access is granted,
   promote to production in the Play Console.
7. **Only after both stores show the new version as live**: if old builds must
   stop working, raise the minimum version (RUNBOOK.md, section 2). Otherwise
   raise "latest" so old builds get a gentle "update available" nudge.

## Never

- Never regenerate the Android keystore or change the app's owner, slug or
  bundle id. Google Play would reject every future upload.
- Never raise the minimum version before the new build is live in both stores.
- Never publish an OTA that needs native code the store build doesn't have.
  It crashes on launch for everyone who gets it.

## Launch day: only real jobs are public (B8)

1. Sherehan's keep/remove sheet is applied: `tools/launch-cleanup/plan.mjs` (usage at the top of the file).
2. This query returns **0**. It counts public jobs from our own sample accounts:

```sql
select count(*) from private.public_board_rows() r
join public.profiles p on p.id = (r.job).employer_id
where p.is_demo or p.is_test_data or p.full_name ~* 'hiring team$';
```

3. Read through the public list once by eye (talentsouq.it.com/jobs): the query can't spot a test job posted by a real account.
