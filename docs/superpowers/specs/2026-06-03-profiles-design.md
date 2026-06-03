# Profiles — Design Spec

- **Project:** Karehan — dual-sided recruitment marketplace
- **Sub-project:** 2 — Profiles (job-seeker profile + CV, employer company profile) + app theme
- **Date:** 2026-06-03
- **Status:** Draft — awaiting user review
- **Builds on:** Foundation & Auth (`docs/superpowers/specs/2026-06-03-foundation-and-auth-design.md`) — `profiles`, `job_seeker_profiles`, `employer_profiles`, storage buckets (`avatars`, `company-logos`, `cvs`), and the seeker/employer Profile tab shells already exist.

---

## 1. Scope

### In scope
- **Job-seeker profile** — personal info (photo, headline, bio, location, phone), work experience (CRUD list), education (CRUD list), skills (predefined list + custom), CV upload (PDF ≤ 5 MB) + in-app preview, profile completeness indicator, portfolio links (LinkedIn / website / GitHub).
- **Employer company profile** — company info (logo, industry, size, HQ, website, description), contact details (name, email, phone), verification badge **display** (columns already exist), soft "complete to post jobs" nudge.
- **App theme** — implement the locked "warm editorial" design system (replaces the foundation's placeholder tokens), with reusable components.

### Out of scope (deferred follow-ups)
- **Employer verification flow** (triggering email-domain / trade-license verification) — badge only displays for now.
- **Multiple job managers** (employer sub-accounts).
- Hard gate blocking job posting on incomplete profile (Jobs sub-project decides any gate; this sub-project ships a soft nudge only).
- Admin management of the skills list (Admin sub-project).

---

## 2. App theme — "warm editorial" (locked)

Replaces the placeholder values in `apps/mobile/src/theme/tokens.ts`.

**Palette**
| Token | Value | Use |
|-------|-------|-----|
| `paper` | `#F2ECE1` | app background (warm sand) |
| `surface` | `#FFFDF8` | cards |
| `ink` | `#231F18` | primary text |
| `muted` | `#8C8273` | secondary text |
| `line` | `#EAE2D4` | hairline borders |
| `emerald` / `emeraldDeep` / `tint` | `#1F6F5C` / `#164C3F` / `#E3EDE6` | **seeker** accent (career/growth) |
| `indigo` / `indigoDeep` / `indigoTint` | `#2B3A67` / `#1E2A4D` / `#E5E8F0` | **employer** accent |
| `ochre` | `#C2871C` | single warm highlight (completeness ring, CV icon) |
| `danger` | `#B4453A` | errors (muted, theme-consistent) |

**Typography** — `Fraunces` (display serif: names, entry titles, section headlines) + `Hanken Grotesk` (UI/body), loaded via `@expo-google-fonts/fraunces` + `@expo-google-fonts/hanken-grotesk` and `expo-font`. Small uppercase labels use `Hanken Grotesk` 700 with `.14em` letter-spacing.

**Texture/depth** — warm layered shadows (`rgba(35,28,18,…)`), hairline borders, subtle grain optional, rounded corners (cards 20, inputs 12, pills 999). Accent is chosen by role at the theme layer (seeker→emerald, employer→indigo).

**Components to add/update** in `src/ui`: update `Button`, `Input`, `Text`, `Screen` to the new tokens + fonts; add `SectionCard`, `Chip`, `CompletenessRing` (SVG), `Timeline`/`TimelineItem`, `FileRow`, `Avatar` (monogram fallback).

---

## 3. Data model (migrations on top of the foundation)

All new tables have owner-only RLS (`auth.uid() = profile_id`), mirroring the foundation's pattern. Cross-role read (employers viewing applicant profiles) is added in the Applications sub-project, not here.

### New columns
- `job_seeker_profiles`: add `linkedin_url text`, `website_url text`, `github_url text`.
- `employer_profiles`: add `description text`, `contact_name text`, `contact_email text`, `contact_phone text`.

### `work_experience`
`id uuid pk`, `profile_id uuid → job_seeker_profiles(profile_id) on delete cascade`, `title text not null`, `company text not null`, `start_date date not null`, `end_date date` (null = current), `is_current boolean default false`, `description text`, `created_at timestamptz`. Indexed on `profile_id`.

### `education`
`id uuid pk`, `profile_id uuid → job_seeker_profiles(profile_id) on delete cascade`, `institution text not null`, `degree text`, `field_of_study text`, `start_year int`, `end_year int`, `description text`, `created_at timestamptz`. Indexed on `profile_id`.

### Skills
- `skills` — `id uuid pk`, `name text not null`, `name_normalized text unique` (lowercased, for dedupe), `is_custom boolean default false`, `created_by uuid` (null for predefined). Seeded with a curated starter list (~100 common tech/business/trade skills). Predefined rows: world-readable (a permissive SELECT policy); custom rows: created by users, owner-readable.
- `job_seeker_skills` — `profile_id uuid → job_seeker_profiles`, `skill_id uuid → skills`, pk `(profile_id, skill_id)`. Owner-only RLS. Adding a custom skill inserts a `skills` row (`is_custom=true`) if no normalized match exists, then links it.

---

## 4. Screens & components

Both live in the existing Profile tab (`app/(seeker)/profile.tsx`, `app/(employer)/profile.tsx`), expanded into a hub + focused editor routes.

### Job seeker
- **Profile hub** (view) — header (avatar/monogram, name, headline, location, completeness ring) + section cards: About, Experience (timeline), Education, Skills (chips), CV, Links.
- **Editors** (focused screens/sheets): Edit About (photo upload, headline, bio, location, phone); Add/Edit Experience; Add/Edit Education; Manage Skills (search predefined + add custom chip); CV upload/replace; Edit Links. Forms use `react-hook-form` + `zod` (schemas in `@karehan/shared`).
- **CV viewer** — in-app PDF preview screen.

### Employer
- **Company hub** (view) — header (logo/monogram, company name, industry·size·HQ, verified badge if set) + soft nudge + cards: About, Company details, Contact, Verification (display only).
- **Editors**: Edit About (description); Edit Company details (logo upload, industry, size, HQ, website); Edit Contact (name, email, phone).

---

## 5. CV upload & preview

- **Upload:** `expo-document-picker` (PDF only) → validate MIME `application/pdf` and size ≤ 5 MB → upload to the private `cvs` bucket at `{uid}/cv.pdf` (overwrite on replace) → store the object path in `job_seeker_profiles.cv_url`.
- **Preview:** generate a short-lived signed URL (`createSignedUrl`) → render with **`react-native-pdf`**. Fallback if integration is problematic: open the signed URL via `expo-web-browser`. (Confirmed at implementation time.)
- **Photo / logo:** `expo-image-picker` → resize/compress → upload to `avatars` / `company-logos` (public) at `{uid}/…` → store on `profiles.avatar_url` / `employer_profiles.logo_url`.

---

## 6. Profile completeness (job seeker)

A pure function `computeCompleteness(profile)` in `@karehan/shared` is the single source of truth (unit-tested via TDD). Weights summing to 100:

| Signal | Weight |
|--------|-------:|
| Profile photo | 15 |
| Headline | 10 |
| About / bio | 15 |
| ≥ 1 work experience | 20 |
| ≥ 1 education | 10 |
| ≥ 3 skills | 15 |
| CV uploaded | 15 |

Surfaced as the header ring + a "what's missing" prompt list. The computed value is written to `job_seeker_profiles.completeness_pct` on save (so later sub-projects — applicant lists, search — can use it without recomputing).

---

## 7. Non-functional

- **Security/RLS:** every new table owner-only; predefined skills world-readable; uploads constrained by the existing `{uid}/…` storage policies; CV bucket stays private (signed URLs only).
- **Accessibility:** inputs labeled; sufficient contrast in the palette (ink on paper, white on emerald/indigo); font scaling respected.
- **Validation:** zod for every editor; CV size/type enforced client-side before upload.
- **Performance:** lazy-load the CV viewer; image compression before upload.

---

## 8. Testing

- **Unit (TDD):** `computeCompleteness` (boundaries per weight), zod schemas (experience dates, education years, links URL format, skill name normalization), `Chip`/`CompletenessRing`/`SectionCard` component tests.
- **Integration (live local Supabase):** RLS isolation for `work_experience`, `education`, `job_seeker_skills` (one user can't read/write another's); custom-skill insert-or-link behavior; CV upload path + signed-URL access scoped to owner.

---

## 9. Dependencies & open items

1. **Branch base** — implementation must sit on a branch that includes the Foundation & Auth code (currently on `feat/foundation-auth`; user manages git/merge).
2. **New libraries** — `expo-document-picker`, `expo-image-picker`, `react-native-pdf` (+ peer `react-native-blob-util`), `@expo-google-fonts/fraunces`, `@expo-google-fonts/hanken-grotesk`, `expo-font`. Installed via `expo install` for SDK-56 alignment.
3. **Skills seed list** — finalize the starter skill set (curated ~100). Admin-managed editing is a later sub-project.
4. **Brand assets** — if real brand colors/logo arrive, they refine the locked palette (single tokens file).

---

## 10. Acceptance criteria

- A job seeker can set photo, headline, bio, location, phone; add/edit/delete work experience and education; add predefined and custom skills; upload a PDF CV (≤ 5 MB) and preview it in-app; add portfolio links — all persisted and protected by RLS.
- The completeness ring reflects the weighted rule and updates as sections are filled; `completeness_pct` is persisted.
- An employer can set logo, description, company details, and contact info; the verified badge displays when set; a soft nudge encourages completion before posting.
- The app renders in the "warm editorial" theme (Fraunces + Hanken Grotesk, emerald for seeker / indigo for employer) — the placeholder tokens are gone.
- New tables have passing RLS integration tests; `computeCompleteness` and the editor schemas have passing unit tests; `pnpm -r typecheck/lint/test` green.
