# Freelance / Individual Recruiter Subscription

**Status: built, behind a flag.** The tier is implemented end to end and its
migrations are verified against a local Postgres (`supabase/tests/solo-tier.integration.test.ts`,
10 cases). It is hidden from sign-up until `EXPO_PUBLIC_SOLO_TIER=1` and the
Stripe prices exist, because advertising it earlier would send people to a
checkout that cannot open.

Source: "Freelance Recruiter Subscription — Product Scope", 17 Sep 2026.
The company bundles are a separate product: `subscription-bundles.md`.

---

## 1. The decision everything else follows from

An individual recruiter is **an employer account with one member**, not a new
role.

Every entitlement path in the database — `consume_credit()`,
`sync_employer_credits()`, and every employer RLS policy — resolves
`private.current_org()` and refuses a caller who belongs to no organization. A
genuinely org-less account type would have needed a parallel copy of all of it.
Reusing the organization gives the tier credits, quota windows, the 80%/100%
warnings, the Stripe webhook and RLS for free — and makes "convert to a company
account later, carrying history over" a one-row update instead of a migration
between two data models.

What distinguishes the tier is therefore data:

| | |
|---|---|
| `employer_profiles.account_kind` | `'individual'` |
| `plan_features.can_post_jobs` | `false` |
| `plan_features.seats` | 1 |
| `plan_features.rollover_months` | 1 on Growth and Pro, 0 on Starter |
| `subscriptions.billing_mode` | `null` — monthly, no 12-month term |

### The bug that only running it caught

`public.effective_plan()` carried a hardcoded list of tier names and mapped
anything else to `'free'`. Adding three tiers without touching it meant every
paying solo subscriber resolved to the free plan — no allowances, no search, and
a subscription they were being charged for. It now asks `plan_features`, which
is already the authority on what a tier includes, so the next tier is a row
rather than a second place to remember.

## 2. Tiers

Monthly. Suggested prices from the source document; the amounts live in Stripe.

| Plan | AED/mo | Searches | Unlocks | CV downloads | Rollover |
|---|---|---|---|---|---|
| `solo_starter` | 299 | 20 | 15 | 15 | — |
| `solo_growth` | 699 | 60 | 50 | 50 | 1 month |
| `solo_pro` | 1,299 | unlimited | 150 | 150 | 1 month |

⚠ Every allowance is a placeholder pending pricing sign-off and lives in
`credit_plan_allowances`, so changing one is an `UPDATE`, not a deploy.

The spec's three meters map onto the credit types that already existed:

| Spec | Credit type | Charged at |
|---|---|---|
| AI searches | `cv_search` | `search_candidates()`, once per search, page 2+ free |
| Candidate unlocks | `cv_summary` | `unlock_candidate()`, once per candidate, forever |
| CV downloads | `cv_view` | the `cv-access` function, which mints the signed URL |

## 3. Unlocks

`candidate_unlocks` is the row that says an organization has opened a
candidate's full profile. The first open spends one `cv_summary` credit; every
later open, by anyone on the team, is free. Charging per view would bill an
employer again for re-reading a shortlist they had already paid for.

This is also what finally meters `cv_summary` for the company bundles, where it
was sold ("CV Summary View: limited / unlimited") and metered nothing.

The charge happens **before** the row is written, so a refused unlock cannot
leave the candidate open.

## 4. Rollover and top-ups

`employer_credits` carries three numbers now, and a spend is measured against
their sum (`credit_ceiling()`):

- `total` — this window's plan allowance. `null` still means unlimited.
- `carried` — unused allowance kept when the window rolls, on a plan that allows
  it, capped at one window's worth so an idle account cannot stack months.
- `purchased` — pay-as-you-go top-ups. **Never reset by a roll.** They were
  bought outright; expiring them at a month boundary would be taking back
  something already sold.

Top-ups are one-off Stripe payments (`create-topup-session`). The credits are
granted by the **webhook**, not by the function that opens checkout, and the
grant is keyed on the checkout session id — Stripe guarantees at-least-once
delivery, so a redelivered event must be a no-op rather than a second grant.

## 5. Moving between tiers, and out of the family

- Solo tiers move **both ways** mid-cycle, prorated by Stripe: monthly billing,
  no commitment to protect. Company bundles still only move up.
- `upgrade-subscription` refuses a move between families outright.
- `set_account_kind()` flips company ↔ individual, and refuses while a
  subscription from the other family is live.
- `convert_to_company_account()` is the growth path. The organization id does
  not change, so jobs, credits, unlocks, threads and history all survive.

## 6. What a solo account does not get

Hidden in the app rather than left to fail at the database: the My Jobs tab,
the dashboard's vacancy card, and the seats UI. `enforce_job_plan_limits()` is
the backstop, and it says *"Posting jobs requires a company account"* rather
than "your plan allows up to 0 active jobs", which would read as a full quota.

## 7. Stripe secrets

```
STRIPE_PRICE_SOLO_STARTER         recurring, interval = month
STRIPE_PRICE_SOLO_GROWTH          recurring, interval = month
STRIPE_PRICE_SOLO_PRO             recurring, interval = month
STRIPE_PRICE_TOPUP_SEARCH_25      one-time
STRIPE_PRICE_TOPUP_UNLOCK_25      one-time
STRIPE_PRICE_TOPUP_DOWNLOAD_25    one-time
```

Pack contents live in `packages/shared/src/credits.ts` (`TOPUP_PACKS`); only the
price ids live in Stripe. Changing what a pack contains must not mean editing a
price, and changing a price must not mean a deploy.

## 8. Admin reporting

`mrrByFamily()` and `countByTier()` report company and individual revenue
separately — the source document asks for it, and the two are not comparable
anyway: one is a 12-month commitment, the other is a plan a recruiter can leave
at the end of any month. A tier with no configured price contributes **nothing**
rather than being priced as Basic.

## 9. Employer branding, 12 months free

Related item from the same document, also built:
`employer_branding_grants.free_until` is stamped 12 months out when an
organization is created, `branding_included()` answers whether branding is
covered right now, and the branding screen warns 60 days before the window
closes. Premium includes branding outright, whatever the grant says.

⚠ The timer runs from **account creation**, not from a global launch date. The
source document leaves that open; per-account is the reading that does not hand
someone who signs up in month 11 a one-month trial.

## 10. Still open

- **Prices.** Not set in Stripe yet, which is what the flag is waiting for.
- **Credit cost per action.** Currently 1 credit per search / unlock / download.
  The source document leaves the ratio unspecified.
- **Trade-licence verification.** The field is captured
  (`employer_profiles.trade_license_no`) and nothing checks it. `license_verified`
  remains the admin-controlled flag it already was.
- **Annual solo plans** (−15% per the document). Only monthly prices exist; the
  price map has room for them without a schema change.
- **Top-up expiry.** They currently never expire. That is a deliberate default,
  not a decision.
