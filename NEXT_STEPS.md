# TalentSouq — Next Steps

**Status as of 2026-08-30.** Ordered by what actually blocks a store release.

The V1 feature set, the employer spec (`docs/specs/employer-mobile-app.md`), the
TalentSouq rebrand, and transactional email are all built and merged. Production
builds for both platforms were submitted on 2026-08-30. What remains is almost
entirely **external**: a domain that serves traffic, legal text that is ours, and
store metadata.

Legend: 🔴 blocks release · 🟡 blocks a feature working correctly in production · 🟢 quality/follow-up

---

## Where things stand (verified 2026-08-30)

| Check | Result |
|---|---|
| `pnpm --filter @talentsouq/mobile lint` | clean, 0 warnings |
| `pnpm --filter @talentsouq/mobile typecheck` | clean |
| `pnpm --filter @talentsouq/mobile test` | 34 suites, 135 tests passing |
| `pnpm --filter @talentsouq/shared test` | 25 suites, 164 tests passing |
| `pnpm --filter @talentsouq/admin typecheck` | clean |
| DB integration tests (`supabase/tests`, own CI job) | 8 suites, 35 tests passing |
| Android build | versionCode **27**, submitted to Play **internal** track |
| iOS build | buildNumber **19**, submitted to **TestFlight** |
| Migrations | 95 in `supabase/migrations/`, replay cleanly from empty + seed |
| Transactional email | Resend key + `SEND_EMAIL_SECRET` + vault secrets set; SPF & DMARC published 2026-08-30 |

---

## 🔴 1. Point `talentsouq.it.com` at a host that serves the app

**This is the single biggest blocker — four separate things fail without it.**

Verified 2026-08-30: DNS resolves (`162.255.119.34`) and plain HTTP returns a `302`,
but **HTTPS times out**. The domain is registered but parked, not serving.

Blocked on it:

- Privacy Policy URL — **required** by both App Store and Play Console.
- The in-app Legal links (`src/about/AboutScreen.tsx` → `/privacy`, `/terms`).
- Job deep links (`.well-known/apple-app-site-association`, `assetlinks.json`).
- Public career pages (`apps/admin/app/careers/[slug]`) used by Employer Branding.

Do this:

1. Point the domain at the Vercel deployment that runs `apps/admin` (it already
   contains `/privacy`, `/terms`, `/careers/[slug]`, `/jobs/[id]`, and both
   `.well-known` files).
2. **Redeploy `apps/admin` first** — see item 2; the current deployment is stale.
3. Verify, expecting `200` on all four:

   ```bash
   for p in /privacy /terms \
            /.well-known/assetlinks.json \
            /.well-known/apple-app-site-association; do
     printf "%-45s" "$p"
     curl -sI "https://talentsouq.it.com$p" -o /dev/null -w "%{http_code}\n"
   done
   ```

   The two `.well-known` files must return `content-type: application/json`
   with **no redirect** — a 301/302 breaks Apple and Google verification.

## 🔴 2. Redeploy the admin app (current deployment is stale)

Verified 2026-08-30: `https://talentsouq-admin.vercel.app/privacy` and `/terms`
both return **404**, even though `apps/admin/app/privacy/page.tsx` and
`terms/page.tsx` exist on this branch. Both `.well-known` files 404 as well. The
live deployment predates them.

Redeploy from the current branch, then re-run the curl check above against the
Vercel URL before pointing the domain at it.

## ✅ 3. Legal entity resolved — Triovate, Dubai (still wants a lawyer pass)

Resolved 2026-09-16 from the company's actual Dubai trade licence (no. 1547905):
the operating entity is **Triovate Management Consultancies L.L.C**, licensed in
Dubai, UAE — not "TalentSouq L.L.C, Amsterdam, Netherlands", which was a guess.
`apps/admin/app/privacy/page.tsx` and `apps/admin/app/terms/page.tsx` (the
actually-published pages) now say so and were already correctly governed by UAE
law, so no governing-law change was needed.

`docs/legal/privacy-policy.md` and `docs/legal/terms-of-service.md` remain a
Triovate-authored generic recruitment-portal template under Indian governing law
that doesn't describe this product (RESDEX, SMS job alerts, Indian TDS tax
certificates, `www.talentsouq.com/ni/nilinks/...` URLs that aren't ours). It is
**not published** and is kept for reference only — see the flag header in either
file before touching it. Still worth a lawyer's pass over the live pages'
substantive terms (liability cap, data-transfer language) now that the entity is
settled.

## 🔴 4. Fill the Play app-signing SHA-256 in `assetlinks.json`

`apps/admin/public/.well-known/assetlinks.json` still contains the literal
placeholder `REPLACE_WITH_PLAY_APP_SIGNING_SHA256`. Android App Links will not
verify until it holds a real fingerprint.

Take it from **Play Console → App integrity → App signing key certificate**
(the *app-signing* key, **not** the upload key `5D:2E…`). Android deep links
need a rebuild + resubmit after this lands, since verification is checked
against the shipped app.

## 🔴 5. Store listing content and assets

Copy is written (`docs/launch/store-listing.md`, EN + ar-SA). What's missing is
artwork and console data entry:

- App icon 1024×1024 (no alpha), Android adaptive foreground, Play feature
  graphic 1024×500 — drafts exist in Canva, need export into
  `apps/mobile/assets/images/`.
- Real device screenshots (iPhone 6.7" and 6.5" sets, plus Android). Use real
  captures, not mockups.
- Play Console: Data safety, content rating, target audience, ads declaration,
  app access / reviewer demo credentials.
- App Store Connect: privacy nutrition label, age rating, support URL, demo
  credentials.

Answers for the two privacy questionnaires are already prepared in
`docs/launch/play-data-safety.md` and `docs/launch/apple-app-privacy.md`.

## 🔴 6. Real-device UAT

Neither store build has been exercised end to end on hardware. On both an
Android and an iOS build, verify:

sign up → log in → password-reset email → deep link back into the app → set new
password → seeker profile + CV upload/view → job search/save/apply → employer job
post → applicant review + status change → interview scheduling → messages and
unread counts → push delivery → Stripe checkout and portal → account deletion.

Also confirm the **placeholder skyline art** (`apps/mobile/assets/images/bg-skyline-*.png`,
committed as build-unblocking placeholders) has been replaced with real artwork
before release — it renders full-bleed at the top of the About screen.

---

## 🟡 7. Confirm hosted Supabase matches local

All migrations are applied and exercised **locally**. The employer-spec work
(organizations, ATS stages, credits, interviews, assessments, branding) landed as
migrations `20260829120000` … `20260829180000` and rewrote RLS across the schema.
The subscription bundles landed as `20260916100000` … `20260916100500` and change
the shape of `subscriptions`, `credit_plan_allowances` and `employer_credits` —
including a data migration that rewrites every `plan = 'pro'` row to `'premium'`.
Apply them in order; they are not independent.

Before launch, apply them to hosted and exercise the RLS paths — particularly the
**hiring-manager narrowing** (`job_assignments`), which is the one policy that
silently returns fewer rows rather than erroring when it is wrong.

Also confirm the push GUCs are set on hosted:

```sql
alter database postgres set "app.send_push_url" = 'https://mosozzwqubqrbarrpijn.supabase.co/functions/v1/send-push';
alter database postgres set "app.send_push_key" = '<send-push-secret>';
```

## 🔴 8. Stripe: create the four bundle prices (nothing can be sold until this is done)

The subscription model is now **free / Basic / Premium** on a fixed 12-month
term, in two payment modes. Full detail: `docs/specs/subscription-bundles.md`.

The code reads price ids from secrets and **throws at checkout if one is
missing**, so this is a hard blocker rather than a degraded experience:

| Secret | Product | Interval |
|---|---|---|
| `STRIPE_PRICE_BASIC_UPFRONT` | Basic | **year** |
| `STRIPE_PRICE_BASIC_INSTALLMENTS` | Basic | **month** |
| `STRIPE_PRICE_PREMIUM_UPFRONT` | Premium | **year** |
| `STRIPE_PRICE_PREMIUM_INSTALLMENTS` | Premium | **month** |

```bash
supabase secrets set STRIPE_PRICE_BASIC_UPFRONT=price_... \
                     STRIPE_PRICE_BASIC_INSTALLMENTS=price_... \
                     STRIPE_PRICE_PREMIUM_UPFRONT=price_... \
                     STRIPE_PRICE_PREMIUM_INSTALLMENTS=price_...
```

⚠ **Also disable "Cancel subscriptions" in the Billing Portal configuration.**
This is the one gap the code cannot close. Both bundles are a 12-month
commitment and `cancel-subscription` honours it (for monthly installments it
cancels at the *term* end, not the next invoice) — but the hosted portal knows
nothing about the term and will happily cancel at the next monthly invoice. The
app already routes its own cancel action away from the portal; the portal is
used only for payment method and invoices.

Then, before charging anyone:

- Confirm final commercial pricing.
- Create live-mode products/prices and swap the keys.
- Re-point the webhook endpoint at hosted Supabase in live mode.
- Rotate any test secret that was shared during setup.
- Re-confirm the web-checkout approach against current App Review and Play
  billing policy for the final product shape.

The old `STRIPE_PRICE_PRO_MONTHLY` / `_YEARLY` secrets are no longer read and
can be removed once no live subscription sits on those prices.

## 🟡 9. Allowance numbers need pricing sign-off

Allowances live in the `credit_plan_allowances` **table**, not code, so changing
them is an `UPDATE`. The figures the bundle spec states (2,000 CV searches/month,
3,000 and 6,000 CV views/year, 25 and 50 job posts/year, 7,500 and 15,000
outreach/year) are set. Still placeholders awaiting sign-off:

- every **free**-tier number,
- Basic's **CV summary** allowance (the spec says only "limited"),
- the **AI** allowances on all three tiers, and `AI_FEATURE_COST` in
  `packages/shared/src/credits.ts` (job description 2, candidate summary 1,
  interview questions 2, offer letter 3).

`cv_summary` is also **not charged anywhere yet** — there is no distinct
summary-view surface in the product, so that allowance currently meters nothing.

## 🟡 10. iOS push credentials

APNs credentials must be uploaded/configured in EAS before production push works
on iOS. Android (FCM) is already wired.

---

## 🟢 Follow-ups (not blocking release)

- **`candidate_ranking` is priced but has no generator.** It is listed in
  `AI_FEATURES`/`AI_FEATURE_COST` at 5 credits, but `ai-recruiter-assist`
  deliberately omits it — ranking is the TalentAi matching pipeline
  (`ai-run-match`), reached from "Ask AI". The edge function rejects unknown
  actions *before* charging, so nothing is billed for nothing today. Either drop
  it from the cost table with a comment pointing at `ai-run-match`, or build a
  real list-level ranking generator. Leaving it as-is invites the next engineer
  to copy the working `AiAssistCard` pattern and ship a 400.
- **Opening the candidate directory spends a CV-search credit.** The default
  unfiltered browse is a search, and it is charged on mount (React Query's 60s
  `staleTime` stops it repeating within a minute). If that proves too eager in
  real use, the fix is to hold the first search until the user actually applies a
  filter or presses search — not to make the charge client-side, which would make
  the limit advisory.
- **`cv_summary` meters nothing.** The allowance exists on all three tiers but
  there is no distinct "CV summary" surface to charge from yet.
- **Auto-send acknowledgements are not wired to a trigger.** The AI Response
  Manager's `auto_send` mode is stored and respected by the settings UI, but
  nothing yet fires an acknowledgement automatically when an application lands —
  `suggest_reply` (always a draft) is the path that is live. Wiring it needs a
  decision about retries and duplicate sends.
- **Proration is not previewed before a mid-term upgrade.** Stripe is told to
  prorate, and the confirm dialog says so in words, but the user is not shown the
  amount. `invoices.createPreview` would give it; it was left out rather than
  guessed at against an untested API version.
- **Cursor pagination** on the feeds once data grows (currently `FlatList` +
  windowing, which is fine at this size).
- **Server-side unread state** for messages, so unread counts sync across
  devices (today they live in SecureStore, per-device).
- **Integrations** in Account Settings stays disabled until there is a provider
  to integrate.
- **Premium modules** (Executive Search, Emiratization Hub, Salary Benchmarking)
  are correctly built as locked + upsell. Premium now exists, and they stay
  locked anyway: none of the three is implemented, and the bundle spec's Premium
  package does not include them. Unlock them in `MODULE_TIERS` when one is
  actually built.

---

## Design-system ground rules (do not regress)

The palette is defined once in `apps/mobile/src/theme/tokens.ts`. Light and dark
carry **identical token keys** — enforced by `tokens.test.ts`.

- **Never a raw hex in a component.** Every colour comes from a semantic token.
- **One action colour:** `primary` (teal `#0E6E63`). Buttons, links, active tabs.
- `accent` (orange `#EA7C20`) means *needs attention* — expiring jobs, pending
  offers. Not decoration.
- `success` (green `#177344`) means *positive terminal state* — hired, verified.
  It is fixed across both role themes, which is why the ATS "Hired" bubble stays
  green on employer screens instead of picking up the role accent.
- `danger` is destructive only.
- `muted` is body/secondary text; `subtle` is one step lighter, for eyebrows and
  tertiary labels. Using the same token for both is what makes a card read flat.
- Every button is `Button` (variant + optional icon); every icon comes from the
  `icons` map in `src/ui/Icon.tsx`; blocks use `SectionCard`; empty lists use
  `EmptyState`; roles use `RoleBadge`.
- Header actions go through `HeaderActions` / `HeaderIconButton` so they share
  one 40pt grid and one badge treatment.
- RTL is handled **per row** (`flexDirection: isRTL ? "row-reverse" : "row"`),
  not by `forceRTL`. Any new row needs the same treatment.
- Every new user-facing string needs an Arabic entry in
  `src/i18n/translations.ts`.

---

## Verifying a change

```bash
pnpm --filter @talentsouq/mobile lint
pnpm --filter @talentsouq/mobile typecheck
pnpm --filter @talentsouq/mobile test
pnpm --filter @talentsouq/shared test
pnpm --filter @talentsouq/admin typecheck
```

Release commands and the Android signing rules live in
[`docs/launch/launch-readiness.md`](docs/launch/launch-readiness.md) and
[`PUBLISHING_TODO.md`](PUBLISHING_TODO.md). **Read the signing banner before
touching anything to do with credentials.**
