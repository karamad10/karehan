# TalentSouq — Google Play Data Safety Form Answers

Use these answers when filling out the Data safety section in Google Play Console.
Base the final submission on the live app behavior — verify before publishing.

---

## Does your app collect or share any of the required user data types?

**Yes.**

---

## Is all of the user data collected by your app encrypted in transit?

**Yes.** All data is sent over HTTPS/TLS. Supabase, Stripe, and Expo enforce encrypted transport.

---

## Do you provide a way for users to request that their data is deleted?

**Yes.** Users can delete their account from **Profile → Account → Delete account** inside the app. Delete account URL (required by Play): `https://talentsouq.it.com/delete-account` — users can also ask by email to privacy@talentsouq.it.com without the app.
This permanently removes their profile, applications/job postings, and associated data.

---

## Data collected and shared

### Personal info

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| Name | Yes | Yes (to employers, for job applications) | Required | Account creation, job applications |
| Email address | Yes | No | Required | Authentication, account recovery, notifications |
| Phone number | Yes | Yes (employers see contact info seeker provides) | Optional | Seeker/employer contact profile |
| Profile photo / avatar | Yes | Yes (visible to other users) | Optional | Profile display |

### Financial info

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| Purchase history | Yes (subscription status only) | No | Required for Pro employers | Gating Pro employer features |
| Payment info | **No** — handled entirely by Stripe hosted checkout; we never see card details | N/A | N/A | N/A |

### Location

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| Approximate location | No | N/A | N/A | N/A |
| Precise location | No | N/A | N/A | N/A |
| City / region (user-provided text) | Yes | Yes (shown on profile) | Optional | Job seeker profile, employer HQ |

### App activity

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| App interactions | Yes | No | Required | App functionality, fraud prevention |
| In-app search history | No | N/A | N/A | N/A |

### App info and performance

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| Crash logs | Yes | No (sent to Sentry, our crash reporting provider) | Required | Crash diagnostics, stability |
| Diagnostics | Yes | No | Required | Performance monitoring |

### Files and docs

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| Files (CV/résumé PDF) | Yes | Yes (to employers the seeker applies to) | Optional | Job applications |

### Messages

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| In-app messages | Yes | Yes (between the seeker and employer in a conversation) | Required | Messaging feature |
| Push notification tokens | Yes | No (sent to Expo push service for delivery) | Required | Push notifications |

### Identifiers

| Data type | Collected | Shared | Required or optional | Purpose |
|---|---|---|---|---|
| User ID | Yes | No | Required | Authentication and data access |
| Device ID | No (Expo push token is not a device identifier for tracking) | N/A | N/A | N/A |

---

## Data sharing clarification

Data is shared only with:
- **Other users** as required for marketplace functionality (e.g. a seeker's profile and CV are visible to an employer they applied to; employer company info is visible to seekers).
- **Service providers (processors):** Supabase (database/storage), Stripe (payments), Expo (push delivery), Sentry (crash reporting). These are processors acting on our behalf, not third-party advertisers.

We do **not** sell user data. We do **not** share data for advertising or marketing purposes.

---

## Is any of the data collected ephemeral (not stored)?

No. All collected data is stored in Supabase (database and file storage) until account deletion.

---

## Ads

Does the app display ads? **No.**
Does the app use an advertising ID? **No.**

---

## Notes for the Play Console form

- Under **"Data shared"**, mark CV/résumé files and messages as "Shared with other users" not "Shared with third parties".
- Under **"Data collected"**, mark crash logs as collected but clarify the purpose is "Analytics / crash reporting" (Sentry).
- The Stripe payment flow opens a hosted web page — card data never enters the app. You can truthfully answer "No" to collecting payment card info.
- Account deletion: mark the in-app deletion method and note it is immediate and permanent.
