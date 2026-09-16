<!--
  LANDED 2026-08-29 from the source-docs bundle (converted from Employer_Mobile_App.docx).
  Text is verbatim; only this note was added.

  ⚠ The 9 `assets/*.png` mockups referenced below were NOT included in the delivered
  bundle. The image links are kept intact so they resolve once the PNGs are dropped
  into `docs/specs/assets/`. Until then they render broken.
-->

# TalentSouq Employer Mobile App — Functional Specification

- **Version:** 1.0 (developer copy)
- **Scope:** Employer Home Screen and the nine sections reachable from it
- **Source:** `Employer_Mobile_App.docx`

The Home screen is a single scrolling surface. A lifecycle rail renders on the left edge and updates on scroll (Intersection Observer in the interactive prototype). Each section below carries its stage tag, which maps to that rail.

![Home screen — full mockup](assets/01-home-screen.png)

---

## Welcome — Dashboard summary card

| | |
|---|---|
| Stage | Welcome |
| Endpoint | `GET /dashboard/summary` |

- Greeting is time-of-day aware: Morning / Afternoon / Evening.
- Four stat tiles: open positions, new applications, offers pending, interviews this week.

---

## Section 1 — Talent Search

| | |
|---|---|
| Stage | 01 · Find |
| CTA | **Search Now** |

Search verified talent across the GCC and international markets.

Features:

- Candidate Database
- AI Smart Matching
- Saved Searches
- CV Folders

**Implementation notes.** Entry point to the candidate database. Saved Searches and CV Folders live behind the "Search Now" CTA as filter tabs, not as separate screens.

![Talent search](assets/02-talent-search.png)

---

## Section 2 — Vacancy Management

| | |
|---|---|
| Stage | 01 · Find |
| CTA | **Manage Jobs** |
| Endpoint | `GET /vacancies/summary` |

Metric row (live counts):

| Metric | Sample value |
|---|---|
| Active Jobs | 18 |
| Draft Jobs | 4 |
| Expiring Jobs | 2 |
| Closed Jobs | 12 |

Actions:

- Create Vacancy
- Edit Vacancy
- Duplicate Vacancy
- Close Vacancy
- View Applicants

**Implementation notes.** "Expiring" should use the amber accent once implemented for the badge state.

![Vacancy management](assets/03-vacancy-management.png)

---

## Section 3 — Applicant Tracking System (ATS)

| | |
|---|---|
| Stage | 04 · Hire |
| CTA | **Open ATS** |

Five-stage funnel:

```
Applied → Screening → Interview → Offer → Hired
```

| Stage | Sample count |
|---|---|
| Applied | 145 |
| Screening | 63 |
| Interview | 22 |
| Offer | 9 |
| Hired | 5 |

**Implementation notes.** Each bubble is tappable and deep-links into the ATS board filtered to that stage. The final "Hired" node always renders in emerald.

![ATS pipeline](assets/04-ats-pipeline.png)

---

## Section 4 — AI Recruiter Assistant (TalentSouq AI)

| | |
|---|---|
| Stage | Cross-stage |
| CTA | **Ask AI** |

Features:

- Job Description Generator
- Candidate Ranking
- Candidate Summary Generator
- Interview Question Generator
- Offer Letter Generator

**Implementation notes.** Consumes the AI credit balance shown in Section 8. Each feature opens a dedicated generator flow with its own credit cost shown before confirm.

---

## Section 5 — Interview Center

| | |
|---|---|
| Stage | 03 · Interview |
| CTA | **View Calendar** |
| Endpoint | `GET /interviews?date=today` |

Today's Interviews (sample):

| Time | Role |
|---|---|
| 10:00 AM | Senior Accountant |
| 2:00 PM | Project Manager |
| 4:30 PM | Sales Executive |

Features:

- Interview Scheduling
- Teams Integration
- Interview Feedback
- Candidate Evaluation Forms

**Implementation notes.** "Today's Interviews" is sorted by time ascending. Teams integration triggers a native calendar/video link on tap.

---

## Section 6 — Assessment Center

| | |
|---|---|
| Stage | 02 · Assess |
| CTA | **Launch Assessment** |

Assessment types (equal weight):

- Psychometric Assessments
- Technical Assessments
- English Language Tests
- Video Screening Questions

**Implementation notes.** "Launch Assessment" opens a picker (candidate + assessment type) before handoff to the assessment provider webview.

---

## Section 7 — Employer Branding

| | |
|---|---|
| Stage | 01 · Find |
| CTA | **Manage Profile** |

Features:

- Company Profile
- Career Page
- Employee Stories
- Corporate Videos

**Implementation notes.** Company-facing content management. Low-frequency screen; keep as a single settings-style entry point.

![Employer branding](assets/05-employer-branding.png)

![Employer branding — alternate](assets/06-branding-alt.png)

---

## Section 8 — Subscription & Credits (signature module)

| | |
|---|---|
| Stage | 07 · Intelligence |
| CTA | **Upgrade Package** |

> ⚠ **Superseded by the bundle spec.** The four credit types below were the
> original design. Packaging has since been decided: free / Basic / Premium on a
> fixed 12-month term, with **seven** metered balances and per-type reset
> periods. See **`docs/specs/subscription-bundles.md`**, which is authoritative
> for what is metered, at what allowance, and when it resets. The gauge treatment
> described here is unchanged and still what ships.

Rendered as instrument dial gauges, one per credit type:

| Credit type | Sample usage | Gauge color |
|---|---|---|
| Job Credits | 12 / 20 | gold |
| CV Search Credits | 450 / 1000 | emerald |
| AI Credits | 85 / 100 | purple |
| Assessment Credits | 120 / 200 | blue |

**Implementation notes.** Dial gauges replace the flat progress bars in the current app so the module reads as instrumentation rather than a marketing meter. Each ring is driven by `used / total`; implement as animated SVG arcs in production. An unlimited balance (Premium CV search) carries a null total and renders as `∞` with an arc that never fills — deliberately distinct from a zero allowance, which reads as full.

![Subscription and credits](assets/07-subscription-credits.png)

![Subscription gauges — wide](assets/08-subscription-gauges-wide.png)

---

## Section 9 — Account Settings

| | |
|---|---|
| Stage | Account |
| CTA | **Manage Account** |

Menu items:

- Company Profile
- Users & Permissions
- Billing & Invoices
- Security Settings
- Integrations
- Notifications

**Implementation notes.** Flat list, chevron-navigated. Matches the existing information architecture in the current app, extended with Security, Integrations, and Notifications per spec.

![Account settings](assets/09-account-settings.png)

---

## Premium Modules (future revenue streams)

| | |
|---|---|
| Stage | 07 · Intelligence |

Rendered locked (padlock icon) for standard-tier accounts. Tapping opens an upsell sheet rather than the feature itself. **Feature-flag per package tier from day one.**

| Module | Description |
|---|---|
| Executive Search | Leadership and C-level hiring service |
| Emiratization Hub | NAFIS tracking, UAE national talent pool, compliance monitoring, Emiratization dashboard |
| Salary Benchmarking | Market salary trends across the GCC |

---

## Endpoint summary

| Section | Method | Path |
|---|---|---|
| Dashboard summary card | GET | `/dashboard/summary` |
| Vacancy Management | GET | `/vacancies/summary` |
| Interview Center | GET | `/interviews?date=today` |

## Stage rail values

`Welcome` · `01 · Find` · `02 · Assess` · `03 · Interview` · `04 · Hire` · `07 · Intelligence` · `Account` · `Cross-stage`
