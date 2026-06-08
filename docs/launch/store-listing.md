<!--
  DRAFT store-listing copy for Karehan. Review/tweak before submitting.
  Character limits are noted per field (current store limits — verify when you submit).
  STRONGLY consider an Arabic localization for the GCC market (App Store & Play both
  support per-locale listings) — duplicate each field in Arabic with a translator.
-->

# Karehan — App Store / Google Play listing copy (draft)

> Positioning: a dual-sided recruitment marketplace for the Gulf/GCC — job seekers find and apply to roles; employers post jobs and manage applicants. Honest, benefit-led, no overclaiming (no "guaranteed job" language — Apple/Google and our own ToS forbid it).

---

## Shared basics
- **Primary category:** Business (alt: Productivity).
- **Secondary category (Play):** Business.
- **Default language:** English. **Recommended:** add an Arabic (ar) localization for every field below.
- **Support URL / email:** [SUPPORT URL or EMAIL]
- **Marketing URL (optional):** [MARKETING SITE]
- **Privacy Policy URL:** [HOSTED PRIVACY POLICY URL]  ← required (draft in `docs/legal/privacy-policy.md`)

---

## Apple App Store

**App name** (max 30 chars)
```
Karehan: Jobs & Hiring
```
(22 chars. Alternatives: `Karehan — Gulf Jobs` · `Karehan: Find Jobs`)

**Subtitle** (max 30 chars)
```
Find jobs. Hire talent.
```
(23 chars. Alt: `Jobs & recruitment, Gulf` · `Apply, hire, get hired`)

**Promotional text** (max 170 chars — editable anytime without review)
```
Your next role or your next hire, in one place. Browse Gulf jobs, apply in a tap, and track every application — or post a job and review applicants fast.
```

**Description** (max 4000 chars)
```
Karehan is a recruitment marketplace built for the Gulf — connecting job seekers with employers in one clean, fast app.

FOR JOB SEEKERS
• Build a profile that stands out — headline, experience, education, skills, and a PDF CV.
• Browse and search active jobs, filter by type and location, and save the ones you like.
• Apply in a tap, add a cover letter, and track every application's status — from submitted to shortlisted to hired.
• Get notified the moment an employer moves your application forward.

FOR EMPLOYERS
• Post jobs in minutes and manage them from a simple dashboard.
• Review applicants with their full profile and CV in one place.
• Move candidates through your hiring stages and keep everyone in sync.
• Upgrade to Pro for unlimited active listings and featured placement that puts your roles in front of more candidates.

WHY KAREHAN
• Made for the Gulf job market.
• Clean, distraction-free design.
• Real-time updates so nothing slips through the cracks.
• Your data is yours — manage notifications and delete your account anytime.

Download Karehan and take the next step — whether that's your next role or your next great hire.
```

**Keywords** (max 100 chars, comma-separated, no spaces needed; don't repeat the app name or category)
```
jobs,job search,hiring,recruitment,careers,employer,apply,CV,resume,vacancies,Gulf,GCC,hire,talent
```
(≈97 chars — trim to fit. Tip: singular forms; Apple auto-handles some plurals.)

**Promotional/What's New (version notes)**
```
First release of Karehan — find jobs, apply, and track your applications; post jobs and manage applicants. We'd love your feedback.
```

---

## Google Play

**App title** (max 30 chars)
```
Karehan: Jobs & Hiring
```

**Short description** (max 80 chars)
```
Find Gulf jobs and apply in a tap, or post a job and manage applicants — fast.
```
(78 chars.)

**Full description** (max 4000 chars) — reuse the Apple description above (Play has no separate keyword field; it indexes the descriptions, so keep relevant terms — jobs, recruitment, hiring, careers, Gulf/GCC — naturally in the text).

---

## Asset checklist (create separately)
- **App icon:** 1024×1024 PNG, no alpha/transparency (Apple), plus the adaptive icon already in `app.json` for Android.
- **Screenshots — iPhone:** 6.7" (1290×2796) and 6.5" (1242×2688) sets. Show: seeker job feed, job detail, applications tracker, employer post-job, applicants inbox, billing/Pro. Add short caption overlays.
- **Screenshots — Android phone:** min 2 (up to 8), 1080×1920 or similar.
- **Feature graphic (Play):** 1024×500.
- (Optional) **App preview video.**
- Use the warm-editorial theme (paper/sand, emerald for seeker, indigo for employer).

## Notes
- **No "guaranteed job/hire" claims** — disallowed and inconsistent with the ToS.
- **Account-based app:** both stores will ask for a **demo account** (a working seeker login AND an employer login) for review — create test accounts on the production backend before submitting.
- **Arabic localization** is high-leverage for the GCC — localize title, descriptions, keywords, and screenshots.
