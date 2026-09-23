# Recruitment Subscription Bundles — implementation & setup

Implements *TalentSouq — Recruitment Subscription Bundle Requirements*.

**Nothing in this system can charge money until the four Stripe prices below
exist and their ids are set as Supabase secrets.** That is the one manual step;
everything else is in the repo.

---

## 1. Tiers

Three tiers, not two: `free` survives as the unpaid entry tier alongside the
spec's Basic and Premium.

| | free | basic | premium |
|---|---|---|---|
| Active job posts | 2 | unlimited | unlimited |
| Featured listings | – | – | ✅ |
| Featured Employer badge | – | – | ✅ |
| User logins (seats) | 1 | 2 | 4 |
| AI Response Manager | – | – | ✅ |
| Dedicated account manager | – | – | ✅ |

Authority: `public.plan_features` (a table, so changing a tier is an `UPDATE`).
`PLAN_LIMITS` in `packages/shared/src/plans.ts` mirrors it for UI gating only
and is never trusted for enforcement.

**The tier no longer follows from the Stripe status.** With one paid price,
"active" meant "Pro". With two, the status only says the subscription is live;
*which* tier was bought comes from the price and is written to
`subscriptions.plan` by the webhook. `effective_plan()` (SQL) and
`effectivePlan()` (TS) are the single rule, and they agree.

Legacy `'pro'` rows map to **premium**, not basic — Pro carried unlimited active
jobs and featured listings, and landing it on Basic would silently strip
capabilities from an account that already had them.

---

## 2. Allowances

`public.credit_plan_allowances`, keyed `(plan, credit_type)`, with a **per-type
reset period**. This is the part most likely to be "tidied up" into a single
global period by a future reader. It cannot be: the spec meters CV search
*monthly* but meters job postings, CV views and outreach across the whole
12-month term.

| credit_type | period | free | basic | premium |
|---|---|---|---|---|
| `job` | year | 2 | **25** | **50** |
| `cv_search` | month | 50 | **2,000** | **unlimited** |
| `cv_view` | year | 20 | **3,000** | **6,000** |
| `cv_summary` | month | 10 | 200 | **unlimited** |
| `outreach_email` | year | 50 | **7,500** | **15,000** |
| `ai` | month | 5 | 25 | 150 |
| `assessment` | month | 0 | 50 | 200 |

**Bold** = stated in the spec. Everything else is a placeholder awaiting pricing
sign-off — deliberately data, so changing it is an `UPDATE`, not a deploy.

Two placeholders answer questions the spec itself left open:
- **Basic `cv_summary` = 200/month.** The spec says only "limited (not
  unlimited)".
- **Basic `ai` = 25/month.** The spec says Basic is "manual — no AI assistance",
  but Pro users already have the AI recruiter-assist tools today; removing them
  would be a regression. Basic keeps a small trial quota, and the *Response
  Manager* is what stays Premium-only.

`total = NULL` means **unlimited**; `total = 0` means a hard zero. Conflating
them either gives Premium away or locks Premium out of what it paid for, so
every helper (`creditFraction`, `creditsRemaining`, `hasCredits`, the gauge, the
SQL) treats them separately.

### Balances belong to the ORGANIZATION, not the user

`sync_employer_credits()` and `consume_credit()` resolve `private.current_org()`,
never `auth.uid()`. This is easy to "simplify" back and it must not be: the
bundles sell 2 and 4 seats, so most callers are **not** the owner. Resolving by
user id gives every colleague their own private allowance and the quota being
sold stops meaning anything. Spending is also permission-checked per credit type,
so a viewer cannot burn the organization's AI balance. Both properties are
covered by `supabase/tests/payments.integration.test.ts` — if you change these
functions, run that suite.

### Quota windows follow the term, not the calendar

`quota_window()` resolves each period against `subscriptions.term_start` /
`term_end`: a term starting on the 9th resets on the 9th. Annual pools run the
length of the term; monthly pools step inside it. Accounts with no term (free,
or lapsed) fall back to the calendar.

---

## 3. What is actually metered

| quota | charged where | bypassable? |
|---|---|---|
| `job` | `jobs_charge_credit` trigger, on insert | no |
| `cv_search` | `search_candidates()` RPC, first page only | no |
| `cv_view` | `cv-access` edge function, which mints the signed URL | no |
| `outreach_email` | `message_threads_charge_outreach` trigger | no |
| `ai` | inside `ai-recruiter-assist` | no |
| `assessment` | existing trigger | no |
| `cv_summary` | `unlock_candidate()` RPC, once per candidate, forever | no |

Deliberate choices:
- **Paging is free.** `search_candidates` charges only at `offset = 0`, so
  scrolling three screens of results costs one credit, not three.
- **An unlock is permanent.** Re-opening a candidate the organization has
  already unlocked costs nothing, and a colleague opening the same profile costs
  nothing — the row is the organization's, not the recruiter's.
- **The count preview is free.** `search_candidates_count` powers the "Show N
  candidates" button while the user is still assembling filters.
- **Applicant CVs are free.** Only CVs opened from candidate *search* are
  metered; reviewing someone who applied to you is normal application handling.
- **Outreach = first contact.** The spec sells "candidate outreach emails" but
  the product has no email surface — outreach is in-app messaging. One charge
  when an employer opens a *new* conversation with a candidate; never when the
  candidate opens it.

---

## 4. Stripe setup — the manual step

### 4.1 Create four prices

All four are recurring subscription prices on the same two products. Both modes
are a fixed 12-month commitment; they differ only in how it is paid.

| Secret | Product | Interval |
|---|---|---|
| `STRIPE_PRICE_BASIC_UPFRONT` | Basic | **year** |
| `STRIPE_PRICE_BASIC_INSTALLMENTS` | Basic | **month** |
| `STRIPE_PRICE_PREMIUM_UPFRONT` | Premium | **year** |
| `STRIPE_PRICE_PREMIUM_INSTALLMENTS` | Premium | **month** |

Set each as a Supabase secret:

```bash
supabase secrets set STRIPE_PRICE_BASIC_UPFRONT=price_... \
                     STRIPE_PRICE_BASIC_INSTALLMENTS=price_... \
                     STRIPE_PRICE_PREMIUM_UPFRONT=price_... \
                     STRIPE_PRICE_PREMIUM_INSTALLMENTS=price_...
```

A missing secret throws at checkout rather than silently selling the wrong
thing. The old `STRIPE_PRICE_PRO_MONTHLY` / `_YEARLY` secrets are no longer
read and can be removed once no live subscription sits on those prices.

### 4.2 ⚠ Stripe returns to the web app, not to the app scheme

`success_url`, `cancel_url` and the portal's `return_url` are validated by
Stripe as http(s) URLs — an app scheme is rejected when the session is created,
so `talentsouq://billing` meant checkout never opened at all. They now point at
`https://talentsouq.it.com/billing/return`, a page in `apps/admin` that bounces
to `talentsouq://billing?status=…` (and explains itself to anyone who bought on
a desktop). Set `PUBLIC_WEB_URL` as a Supabase secret to override the host on a
preview deployment:

```bash
supabase secrets set PUBLIC_WEB_URL=https://talentsouq-preview.vercel.app
```

This means **the web app must be deployed and serving HTTPS before checkout
works** — see the domain item in `docs/launch/launch-readiness.md`.

### 4.3 ⚠ Configure the Billing Portal to disable cancellation

**This is the one hole the code cannot close.** Both bundles are a 12-month
commitment. `cancel-subscription` honours that — for monthly installments it
sets `cancel_at` the term end rather than the next invoice, so someone cannot
walk away in month two. But the Stripe **Billing Portal** does not know about
the term: unless its configuration has cancellation turned off, a customer can
open the portal and cancel at the next monthly invoice regardless.

In the Stripe Dashboard → Settings → Billing → Customer portal, **disable
"Cancel subscriptions"**. The app already routes its own cancel action to
`cancel-subscription`; the portal is used only for payment method and invoices.

### 4.3 Webhook

Unchanged endpoint, extended behaviour: it now resolves the tier from the price,
writes `billing_mode` / `term_start` / `term_end`, and calls
`sync_employer_credits_for` so an upgrade raises allowances immediately rather
than whenever the employer next opens the app. An unrecognised price leaves the
stored tier alone rather than guessing, so a hand-made subscription in the
dashboard cannot silently downgrade an account.

---

## 5. Mid-cycle upgrade

`upgrade-subscription` moves Basic → Premium with
`proration_behavior: "create_prorations"`. The term is **not** restarted:
swapping the price inside the current billing period leaves that period's
boundaries alone, which keeps `term_start` stable, and
`sync_employer_credits_for` only resets `used` when the window actually moves.
So the employer keeps the term they bought, spent quota carries over, and the
ceilings rise at once. Verified: 120/3,000 CV views before → 120/6,000 after.

Downgrades are deliberately absent — the term is a fixed commitment, so
Premium → Basic is a renewal decision, not a mid-term one.

---

## 6. Premium features

- **Featured Employer badge** — `employer_profiles.is_featured_employer`,
  denormalised so seekers can see it without reading `subscriptions` (which is
  org-members-only). Written **only** by trigger: employers can update their own
  profile row, so a `BEFORE` trigger overwrites whatever the client sent with
  the plan-derived value. It cannot be self-awarded, and it drops on
  cancellation *or deletion* of the subscription row. Worth +3 in the
  recommendation scorer — smaller than a featured listing's +6, because it lifts
  everything the employer posts.
- **AI Response Manager** — Premium-gated in the database *and* re-checked live
  in the edge function, so a downgrade stops generation immediately. Two
  capabilities at deliberately different risk: `suggest_reply` is **always** a
  draft (free-form replies are where automation can promise a visa nobody
  agreed to), while `auto_send` governs application acknowledgements only —
  bounded, factual, and the thing candidates complain about not receiving.
  Charges no AI credits: an "automated" feature that stops answering mid-month
  because a balance ran out is worse than not having it.
- **Dedicated account manager** — flagged in `plan_features` and surfaced in the
  UI. The assignment itself is an ops commitment, not software.

---

## 7. Admin revenue reporting

`estimateMrr()` is now **per tier**. It previously took one `{monthly, yearly}`
pair, which was correct when there was one paid tier and silently wrong the
moment there were two — every Basic account would be counted at the Premium
price, or vice versa. Set these on the admin deployment once pricing is signed
off (they are display figures only; the dashboard holds no Stripe key):

```
ADMIN_BASIC_MONTHLY_PRICE    ADMIN_BASIC_YEARLY_PRICE
ADMIN_PREMIUM_MONTHLY_PRICE  ADMIN_PREMIUM_YEARLY_PRICE
```

The retired `ADMIN_PRO_*` vars still act as a fallback for the Basic figures, so
an un-migrated deployment reports something plausible rather than zero.

## 8. Notifications

`consume_credit` raises a `quota_warning` notification at **80%** and **100%**,
once each, at the highest threshold newly crossed — a spend jumping 70% → 100%
says "you're out", not "you're getting low". Unlimited balances never warn.
Routes to `/(employer)/credits`, since the useful next action is seeing which
gauge is full.

---

## 9. Who may buy

Billing actions resolve the caller's ORGANIZATION (`_shared/org.ts`, mirroring
`private.current_org()`), not their user id, and require `org.manage_billing` —
owner and admin only. This is not cosmetic: an organization id IS the founder's
profile id, so keying a purchase on `user.id` silently bought a subscription
under an invited colleague's own profile, which no one in the company could
read. The app hides the buy/upgrade/cancel actions for everyone else and says
who to ask.

---

## 10. Still open

- ~~`cv_summary` is not charged anywhere.~~ **Resolved 2026-09-21.** Opening a
  candidate's full profile out of search now spends one `cv_summary` credit,
  once per candidate per organization and free thereafter — see
  `candidate_unlocks` in `freelance-recruiter-subscription.md` §3.
- **Placeholder allowances** (see §2) need pricing sign-off.
- **Prices themselves** are excluded from the spec by design — the amounts are
  set in Stripe, not here.
- **At-least-once billing on retry.** The directory query sets `retry: false`
  precisely because a retried search that already succeeded server-side would
  charge twice. Anything new that spends a credit should do the same.
