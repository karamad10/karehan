# Backups

Two layers:

1. **Supabase's own daily backups.** Kept for 7 days, no point-in-time
   recovery. Restoring one replaces the *whole* production database
   (Supabase dashboard → Database → Backups). Use it only when most of the
   database is gone.
2. **Our nightly backup on Karam's Mac.** An encrypted copy of the database
   every night and of all uploaded files (CVs, photos, logos) every Sunday.
   Kept 30 nights and 8 weeks. Each one is test-restored as soon as it's made.
   Use it to get back particular rows or files, or if the Supabase account
   itself is lost.

The Mac copies never leave the Mac, so no new company holds user data. That
matches the privacy policy.

## What runs, and where

| | |
|---|---|
| Schedule | every night at 03:30 (runs on wake if the Mac was asleep) |
| Backups | `~/TalentSouqBackups/db/` and `~/TalentSouqBackups/storage/` |
| Log | `~/TalentSouqBackups/backup.log` |
| Last success | `~/TalentSouqBackups/last-good-backup` |
| Key | `~/.talentsouq-backup.key` (AES-256; **keep a copy offline**) |
| Scripts | `scripts/backup/` in the repo; installed copies in `~/Library/Application Support/TalentSouqBackup/` |

It needs the Mac on (or asleep, not shut down), signed in, online, and Docker
Desktop running for the test restore. A failure shows a macOS notification.

**Without the key file the backups can't be opened.** Keep a copy somewhere
safe that isn't this Mac (a password manager or a USB stick in a drawer).

## Commands

```
scripts/backup/install.sh              # schedule it (again after editing the scripts)
scripts/backup/install.sh uninstall    # stop it (keeps existing backups)
launchctl kickstart gui/$(id -u)/com.talentsouq.backup   # run one now
scripts/backup/backup.sh --storage     # run one now from the repo, with files
scripts/backup/restore-check.sh        # test-restore the newest backup
```

## What the test restore checks

`restore-check.sh` decrypts the backup and loads it into a throwaway Postgres
17.6 container (the same version as production; never the local dev stack and
never production). It then checks:

- every table has exactly the rows the backup holds;
- the sign-up trigger on `auth.users` exists.

Then it deletes the container.

## Getting data back

Turn on maintenance mode first if the app is misbehaving (RUNBOOK.md, section 1).

### Some rows were deleted or damaged

1. Load the backup from before the damage and keep it running:

   ```
   ls -1t ~/TalentSouqBackups/db/
   KEEP=1 scripts/backup/restore-check.sh ~/TalentSouqBackups/db/talentsouq-db-<date>.tar.gz.enc
   ```

2. Look at the old data:

   ```
   docker exec -it ts-restore-check psql -U supabase_admin -d postgres
   ```

3. Export just the rows you need as SQL, for example one employer's jobs:

   ```
   docker exec ts-restore-check psql -U supabase_admin -d postgres -At -c \
     "select format('insert into public.jobs select * from json_populate_record(null::public.jobs, %L) on conflict (id) do nothing;', row_to_json(j)) from public.jobs j where employer_id = '<id>'" \
     > /tmp/restore-rows.sql
   ```

4. Read the file, then apply it to production:

   ```
   npx -y supabase@2.116.0 db query --linked -f /tmp/restore-rows.sql
   ```

5. Delete the export and the container: `rm /tmp/restore-rows.sql; docker rm -f ts-restore-check`.

### Uploaded files were deleted

```
mkdir -p /tmp/ts-files && cd /tmp/ts-files
openssl enc -d -aes-256-cbc -pbkdf2 -iter 600000 -md sha256 \
  -pass file:$HOME/.talentsouq-backup.key \
  -in ~/TalentSouqBackups/storage/talentsouq-storage-<date>.tar.gz.enc | tar -xzf -
# files are under <bucket>/<path>; put one back:
npx -y supabase@2.116.0 storage cp ./cvs/<path> ss:///cvs/<path> --experimental --linked
```

Delete `/tmp/ts-files` afterwards: it holds CVs.

### The whole database is gone

Use Supabase's own backups first (dashboard → Database → Backups). If those
are gone too (account lost), create a new Supabase project and load the newest
Mac backup into it in the same order `restore-check.sh` uses:
`roles.sql`, `managed.sql`, `schema.sql`, `managed.sql` again, then `data.sql`
with `set session_replication_role = replica;`. Then point the apps at the new
project (RUNBOOK.md, section 7 lists every place a key or URL lives).
