# Phase 2 — gap plan

**Source:** [Talentsouq Phase 2 – Developer Requirements](requirements/Talentsouq%20Phase%202%20%E2%80%93%20Developer%20Requirements.docx) (Sherihan, 4 Nov 2026).
**Checked against:** `main` at 7 Dec 2026.
**Sizes:** S = days, M = 1–2 weeks, L = 3+ weeks. These are rough, for ordering only.

## Summary

Phase 2 is not a fresh start. The AI groundwork is already live:
- Claude for reading text and writing drafts.
- Voyage embeddings in pgvector for meaning-based matching.
- A match score with a reason line, and weights the admin can change.
- A weekly match digest.
- A CV reader and an AI job-description helper.

Most of the must-haves (R1–R4) are about connecting these pieces to the screens the spec describes and adding the missing rules. R5, R6 and R8 depend on outside parties or on new product work.

**Decision needed first: where the data is hosted.** The spec asks for personal data in a UAE or KSA cloud region. Production Supabase is in **eu-central-2 (Zurich)**. Moving it means a new project, a data migration and new keys in every app. Before any build work, confirm whether this is a hard requirement and whether Supabase offers a Gulf region.

## Must-haves (R1–R4)

### R1 — AI search in plain language · M
**Built:**
- `ai-parse-intent` turns free text into structured filters and an embedding.
- It is only used for the Companion (weekly matches), not in the search boxes.
- Quick Hire takes a free-text brief on the employer side.

**Missing:**
- **Seekers:** the Jobs search box sends the text to the parser. The understood filters show as chips the user can remove or edit, using the chip components the app already has.
- **Seekers:** similar titles (for example, "site engineer" also returns "civil engineer") through the shared skills and titles list (see the technical section).
- **Employers:** the same free-text search on Find candidates. Results show the score and reason (R2), matched skills and missing skills.
- **Employers:** save a search, so saved searches can drive R3 alerts. The `saved_searches` table exists for seekers; employers need their own.
- **Fallback:** keyword search when the AI fails or takes longer than 5 seconds.
- **Arabic:** an Arabic test set for the parser.
- **Speed:** a timing check against the 2-second target.
- **Optional:** voice input with the phone's built-in dictation.

### R2 — Match score with reasons · S
**Built:**
- `_shared/match-score.ts`: the score, the factor weights and a one-line reason.
- The admin can change the weights (`app_settings.match_weights`).

**Missing:**
- The rule that a missing must-have licence caps the score at 50. This is marked "Not yet" in the code, because licences aren't stored as structured data. It needs licence and certificate fields on profiles and a must-have flag on job requirements.
- Line up the factors with the spec's 40/20/15/15/10 split. Qualifications and Activity may not be separate factors today.
- Confirm the score shows on seeker job cards and on employer candidate cards.
- Confirm the score updates within 10 minutes of a profile or job edit.

### R3 — Smart notifications · M
**Built:**
- The weekly AI digest.
- Job alerts from saved searches.
- Push notifications, and email through Resend.

**Missing:**
- Instant alerts when a new match scores at or above the user's threshold. The default is 75, and the user can change it in settings.
- At most 5 alerts per day. Any extra matches go into one daily digest.
- Quiet hours from 10 pm to 8 am in the user's timezone. This needs a timezone stored per user.
- A "Not relevant" action on every alert, stored and used to lower similar matches.
- On/off controls for push, email and WhatsApp (R5).
- Application status alerts for seekers (viewed, shortlisted, rejected). Check what already exists.

### R4 — Job description from the title · S–M
**Built:**
- `JobDescriptionAssist` and `ai-recruiter-assist` draft the description, responsibilities, requirements and nice-to-haves.
- Each draft costs one AI credit.

**Missing:**
- Autocomplete for the job title, from the shared titles list.
- Optional quick fields before generating.
- English and Arabic results in tabs, every field editable.
- Regenerate, Make shorter and More formal buttons.
- Benefits and qualifications sections. Reuse the company's saved benefits and description.
- Refuse to generate age, gender, religion or nationality restrictions, and warn when the employer types them.
- On publish, save the required skills as structured tags, which R2 also needs.
- Check it finishes within 5 seconds.

## Should-haves (R5–R8)

| | Feature | Built | Size | Depends on |
|---|---|---|---|---|
| R5 | WhatsApp alerts and apply | Nothing | M | A WhatsApp Business API account (Meta or a provider), approved message templates, opt-in and opt-out. Fits with the SMS provider decision that's still open. |
| R6 | UAE Pass / Nafath verification | Nothing (company "verified" badge exists) | L | Registering as a relying party with UAE Pass and Nafath. Those approvals take weeks and need company documents, so apply early. |
| R7 | AI CV builder | CV upload fills the profile (`cv-import`) | M | A question-led flow for people without a CV, plus a clean PDF in English and Arabic. |
| R8 | Emiratisation / Saudization tracker | A premium-module placeholder only | M | Staff and nationals counts, a target/current/gap dashboard, and matching national candidates **only on the employer's request**. Get a legal check on filtering by nationality. |

## Technical requirements

| Requirement | Status |
|---|---|
| Hosted AI API, no custom training | ✅ Claude (Haiku 5.5) for parsing and drafts; Voyage for embeddings |
| Cost per 1,000 requests | ⬜ To price from real token counts once R1 and R4 work |
| pgvector plus rule-based score | ✅ |
| One shared skills and titles list (EN/AR) | ⬜ Doesn't exist yet. **Build it first**: R1, R2 and R4 all depend on it. |
| Background queue; push and email | 🟡 Push, email and the weekly cron exist. Instant alerts (R3) need a queue. |
| Data in a UAE or KSA region | ❌ Currently eu-central-2 (Zurich). See the decision above. |
| Consent for AI processing of CVs | ✅ Already in CV import and CV match |
| User can delete their data | ✅ The delete-account page exists |
| Admin: weights, threshold, AI usage and cost, flagged job descriptions | 🟡 Weights exist. Threshold, usage and cost, and flagged job descriptions are missing. |
| Fallback when AI takes over 5 seconds | 🟡 Per feature; add it to R1 and R4 |
| Log AI requests without passwords or ID numbers | ⬜ Check what is logged today |

## Suggested order

1. **Decide:** data region; WhatsApp and SMS provider; whether to apply for UAE Pass and Nafath now, since the approvals are slow.
2. **Foundation:** the shared EN/AR skills and titles list; structured licences and skill tags.
3. **R1** search on both sides → **R4** finishing touches → **R2** licence cap and factor split.
4. **R3** rules (threshold, cap, quiet hours, "Not relevant") and the admin threshold and usage views.
5. **R7**, **R8**, then **R5** and **R6** as their outside approvals arrive.
6. A beta with selected employers, and a test report against every acceptance criterion in the spec.
