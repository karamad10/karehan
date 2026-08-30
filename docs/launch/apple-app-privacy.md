# TalentSouq — Apple App Privacy (Nutrition Label) Answers

Use these answers when filling out the App Privacy section in App Store Connect.
Apple's form is at: App Store Connect → Your App → App Privacy.

---

## Does your app collect data?

**Yes.**

---

## Data types collected

For each category, answer the sub-questions about whether data is used to track the user,
linked to their identity, or used for third-party advertising.

### Contact Info

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| Name | Yes | Yes | No |
| Email address | Yes | Yes | No |
| Phone number | Yes (optional, user-provided) | Yes | No |

**Purposes:** App functionality, account management.

### User Content

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| Photos or videos (profile photo, company logo) | Yes | Yes | No |
| Other user content (CV/résumé PDF, job postings, cover letters, messages) | Yes | Yes | No |

**Purposes:** App functionality.

### Identifiers

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| User ID | Yes | Yes | No |
| Device ID | No | N/A | N/A |

**Purposes:** App functionality, authentication.

### Usage Data

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| Product interaction | Yes | Yes | No |

**Purposes:** App functionality, analytics (internal only).

### Diagnostics

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| Crash data | Yes | No (anonymous device context only via Sentry) | No |
| Performance data | Yes | No | No |

**Purposes:** App functionality (crash reporting, stability).

### Financial Info

| Sub-type | Collected | Linked to identity | Used for tracking |
|---|---|---|---|
| Purchase history (subscription status) | Yes | Yes | No |
| Payment info | **No** — Stripe handles card data on a hosted page outside the app | N/A | N/A |

**Purposes:** App functionality (employer Pro feature gating).

### Location

Not collected. Users optionally type a city/region as text in their profile — this is treated as User Content, not device location.

### Health & Fitness, Browsing History, Search History, Sensitive Info

Not collected.

---

## Does your app use data to track users?

**No.** TalentSouq does not track users across other companies' apps or websites. No advertising network, data broker, or third-party analytics SDK is used for tracking.

---

## Third-party SDKs / partners

| Partner | Data sent | Purpose |
|---|---|---|
| Supabase | All user data (stored here) | Database, authentication, file storage |
| Stripe | Subscription/payment flow (hosted page) | Payment processing |
| Expo (EAS) | Push notification token | Push delivery |
| Sentry | Crash logs, device context | Crash reporting |

None of these partners receive data for advertising or cross-app tracking purposes.

---

## Notes for App Store Connect

- Select **"Data Not Used to Track Users"** at the top-level question.
- For crash data / diagnostics: use **"Diagnostics"** category, mark as **"Not linked to identity"**.
- For CV files: use **"Other User Content"**, mark as **"Linked to identity"**, purpose **"App Functionality"**.
- For messages: use **"Other User Content"**, mark as **"Linked to identity"**, purpose **"App Functionality"**.
- Payment info: answer **"No"** — Stripe's hosted checkout means no payment data enters the app.
- Apple requires the privacy policy URL to be live and publicly accessible before submitting for review.
  Host the final policy at `https://talentsouq.it.com/privacy` and enter that URL in App Store Connect.
