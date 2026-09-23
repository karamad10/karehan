# Seeded talent pool

Generates and loads the demo talent pool: 300 candidates with coherent
profiles, work history, education, skills, languages, certifications and a real
PDF CV each, plus 36 employers and 450 vacancies.

Everything is marked `is_test_data = true`, so the purge still removes it all in
one go.

## Why it exists

The previous seed cycled each attribute independently, which produced people
who could not exist — a Saudi national with a high-school education working as
a Frontend Engineer on OMR 12,000 a month, a PhD in Design employed as a
Financial Analyst — 122 candidates sharing one bio and twelve job titles, and
450 vacancies sharing two descriptions. It also gave 126 candidates a `cv_url`
pointing at a file that was never uploaded, which is why "Couldn't open the CV"
was the most common thing an employer saw.

Here a person is generated as a whole: nationality picks the name, the city
picks the currency, the role picks the skills and the field of study, and the
salary follows the seniority and the sector.

## Running it

```bash
export SERVICE_KEY='<service-role key>'   # never commit this
node load.js          # users, profiles, history, skills, CVs
node label.js         # records each candidate's sector on the profile row
node load-jobs.js     # employers and vacancies, rewritten in place
```

`load.js` is idempotent: ids are derived from each person's index, so a second
run updates the same 300 people instead of creating 300 more.

`load-jobs.js` deliberately does **not** change a job's `employer_id`, `status`
or `is_featured`. Each is gated by a plan-limit trigger ("the free plan allows
up to 2 active jobs", "featured listings require a Premium subscription"), and
the values already there are the ones that satisfy it.

After loading, applications, invites and conversations are realigned in SQL so
an applicant's field matches the vacancy's — with about one in eight left
out-of-field, because a board where everyone applies in their own sector is its
own kind of tell.
