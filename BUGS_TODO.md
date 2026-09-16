# Bug / UX TODO — employer app screenshots review (2026-08-31)

Source: manual screenshot pass through the employer app (Feed, Plans & billing, Company
story/videos, Applicants, Schedule interview, TalentAi, CV folders, Candidate filters).
Each item below is 1:1 with an issue called out in that pass.

- [x] 1. **Delete image button looks bad** — the red circular "×" badge on the feed image
      cropper (top-right of the thumbnail) needs a proper icon/style treatment, not a raw
      red dot with an X.

- [x] 2. **Plans & billing page is a dead end** — currently just shows the active "Pro" plan
      with "Plan changes are managed by your organization." Add real plan tiers (with the
      ability to downgrade/reduce plan), not just a read-only status card.
      → Done as free / Basic / Premium with both payment modes, the term dates, and a
      mid-term Basic→Premium upgrade (`docs/specs/subscription-bundles.md`).
      **Mid-term *downgrade* is deliberately absent**: both bundles are a fixed 12-month
      commitment, so Premium→Basic is a renewal decision, not a mid-term one. Ending a
      subscription is offered instead, and it honours the term.

- [x] 3. **Video visibility toggle uses an eye icon** — under "Corporate videos", replace the
      eye/eye-slash icon with an explicit green "Publish" button; once published it should
      flip to an "Unpublish" state in a different color so the action is reversible and
      obvious.

- [x] 4. **Applicants page is repetitive** — the flat list repeats "N applicants … View" per
      job row. Redesign into tabs or a better-organized layout (e.g. grouped by status, or
      a summary + drill-down) instead of one long repeated list.

- [x] 5. **Schedule interview uses static day/time pill grids** — replace the "Today /
      Tomorrow / Tue 1 / Wed 2…" and 30-min time-slot buttons with a proper date picker
      (calendar) + time picker component.

- [x] 6. **"Show me jobs now" (TalentAi) never returns matches** — always shows "No new
      matches right now." Unclear if this is a matching-logic bug or just sparse seed data.
      Investigate, and in the meantime seed ~500 new/varied test job + candidate records
      covering more industries/skills so matching can actually be exercised.

- [x] 7. **AI-generated text blocks are hard to read** — the CV-match summary / interview
      questions cards (dense paragraph + bullet dump) need better typography/formatting
      (spacing, headings, line length), and should get a "Copy all" button.

- [x] 8. **Skills chip picker is a giant unbounded grid** — "Your key skills" currently dumps
      10 suggested chips in a multi-row grid. Replace with: 1 row showing the top 4
      matching suggested chips, plus a searchable select/dropdown list to add any other
      skill.

- [x] 9. **No country/city picker on "Where?" (location) step** — the AI companion location
      step is a freeform text input ("e.g. Amsterdam, or Dubai / GCC"). Reuse the
      country/city picker component that exists elsewhere in the app, and replace *all*
      other freeform country text inputs across the app with it (candidate filters
      Location/Nationality, etc.).

- [x] 10. **Can't add candidates to CV folders** — folders ("Main", "Secondary") always show
      "0 candidates" / "Empty — add candidates from search results." Adding a candidate to
      a folder from search results doesn't work — needs investigation + fix.

- [x] 11. **Industry/category filter is a giant chip grid** — in Candidate filters, replace
      the ~20-chip industry/category grid with a searchable select dropdown (same pattern
      as requested for skills, #8).

- [x] 12. **Gender filter missing "Prefer not to say"** — currently only Male / Female /
      Other. Add a "Prefer not to say" option.

- [x] 13. **Nationality filter is a blank freeform text field** — add the same country
      picker (see #9) to Nationality, and to any other country-type field.

- [x] 14. **"Invite to" company field needs better UX** — replace with a short list of
      suggested companies; if there are more than 7 companies, switch to a searchable
      select dropdown instead of listing them all inline.
