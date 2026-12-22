// Writes the generated pool to production: auth users, profiles, the seeker
// record, history, education, skills, languages, certifications, and a real CV
// in storage for every single person.
//
// Idempotent. Ids are derived from the person's index, so a second run updates
// the same 300 people rather than creating 300 more.
const { generate } = require("./generate");
const { cvFor } = require("./pdf");

const PROJECT = "mosozzwqubqrbarrpijn";
const URL = `https://${PROJECT}.supabase.co`;
const KEY = process.env.SERVICE_KEY;
if (!KEY) throw new Error("SERVICE_KEY is required");
// Never write a password in this file: the repository is public.
const PASSWORD = process.env.SEED_PASSWORD;
if (!PASSWORD) throw new Error("SEED_PASSWORD is required");

const COUNT = Number(process.env.COUNT || 300);
const people = generate(COUNT);

// Matches the ids the original seed used, so the 120 that already exist are
// updated in place and keep their applications, invites and message threads.
const idFor = (i) => `00000000-0000-0000-0002-${String(i).padStart(12, "0")}`;

async function rest(path, { method = "GET", body, headers = {} } = {}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: "return=representation,resolution=merge-duplicates",
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

async function chunked(label, rows, fn, size = 100) {
  for (let i = 0; i < rows.length; i += size) {
    await fn(rows.slice(i, i + size));
    process.stdout.write(`\r${label}: ${Math.min(i + size, rows.length)}/${rows.length}   `);
  }
  process.stdout.write("\n");
}

async function uploadCv(person, id) {
  const body = cvFor(person);
  const res = await fetch(`${URL}/storage/v1/object/cvs/${id}/cv.pdf`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/pdf",
      "x-upsert": "true",
    },
    body,
  });
  if (!res.ok) throw new Error(`cv ${id} -> ${res.status} ${(await res.text()).slice(0, 200)}`);
}

async function ensureUser(person, id) {
  const payload = {
    id,
    email: person.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: {
      role: "job_seeker",
      full_name: person.fullName,
      is_test_data: true,
      test_data_label: "seed:talent-pool-2026",
    },
  };
  let res = await fetch(`${URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  // GoTrue reports "this id already exists" as a 500 carrying the Postgres
  // unique-violation code, not as a 409, so the code is what is checked.
  const body = res.ok ? "" : await res.clone().text();
  if (!res.ok && (res.status === 422 || res.status === 409 || body.includes("23505") || body.includes("already been registered"))) {
    // Already there (this id, or this email on the 120 that predate this run).
    res = await fetch(`${URL}/auth/v1/admin/users/${id}`, {
      method: "PUT",
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email: person.email, email_confirm: true, user_metadata: payload.user_metadata }),
    });
  }
  if (!res.ok) throw new Error(`user ${id} -> ${res.status} ${(await res.text()).slice(0, 200)}`);
}

(async () => {
  const withIds = people.map((p, i) => ({ ...p, id: idFor(i + 1) }));

  // 0. Auth users. The 120 that already exist are updated, not duplicated, so
  //    their applications, invites and conversations survive.
  let made = 0;
  for (const p of withIds) {
    await ensureUser(p, p.id);
    made++;
    if (made % 25 === 0 || made === withIds.length) process.stdout.write(`\rusers: ${made}/${withIds.length}   `);
  }
  process.stdout.write("\n");

  // 1. Skills the sectors reference must exist before anyone can be linked.
  const allSkills = [...new Set(withIds.flatMap((p) => p.skills))];
  const existing = await rest(`skills?select=id,name`);
  const byName = new Map(existing.map((s) => [s.name.toLowerCase(), s.id]));
  const missing = allSkills.filter((s) => !byName.has(s.toLowerCase()));
  if (missing.length) {
    // `name_normalized` is the table's dedupe key and has no default, so it is
    // supplied here rather than discovered by a 23502 in production.
    const made = await rest("skills", {
      method: "POST",
      body: missing.map((name) => ({ name, name_normalized: name.trim().toLowerCase(), is_custom: false })),
    });
    for (const s of made) byName.set(s.name.toLowerCase(), s.id);
  }
  console.log(`skills: ${allSkills.length} referenced, ${missing.length} created`);

  // 2. Languages and certifications are lookup tables too.
  const allLangs = [...new Set(withIds.flatMap((p) => p.languages.map((l) => l.name)))];
  const langRows = await rest("languages?select=id,name");
  const langBy = new Map(langRows.map((l) => [l.name.toLowerCase(), l.id]));
  const missingLangs = allLangs.filter((l) => !langBy.has(l.toLowerCase()));
  if (missingLangs.length) {
    const made = await rest("languages", { method: "POST", body: missingLangs.map((name) => ({ name, name_normalized: name.trim().toLowerCase() })) });
    for (const l of made) langBy.set(l.name.toLowerCase(), l.id);
  }

  const allCerts = [...new Set(withIds.flatMap((p) => p.certs))];
  const certRows = await rest("certifications?select=id,name");
  const certBy = new Map(certRows.map((c) => [c.name.toLowerCase(), c.id]));
  const missingCerts = allCerts.filter((c) => !certBy.has(c.toLowerCase()));
  if (missingCerts.length) {
    const made = await rest("certifications", { method: "POST", body: missingCerts.map((name) => ({ name, name_normalized: name.trim().toLowerCase() })) });
    for (const c of made) certBy.set(c.name.toLowerCase(), c.id);
  }
  console.log(`languages: +${missingLangs.length}, certifications: +${missingCerts.length}`);

  // 3. Profiles. The auth users are created separately (SQL); this fills in the
  //    parts the trigger cannot know.
  await chunked("profiles", withIds, (batch) =>
    rest("profiles?on_conflict=id", {
      method: "POST",
      body: batch.map((p) => ({
        id: p.id,
        email: p.email,
        full_name: p.fullName,
        role: "job_seeker",
        is_test_data: true,
        last_active_at: p.lastActiveAt,
      })),
    }));

  await chunked("seeker profiles", withIds, (batch) =>
    rest("job_seeker_profiles?on_conflict=profile_id", {
      method: "POST",
      body: batch.map((p) => ({
        profile_id: p.id,
        location: p.location,
        country_code: null,
        phone: p.phone,
        headline: p.headline,
        bio: p.bio,
        cv_url: `${p.id}/cv.pdf`,
        completeness_pct: p.completeness,
        linkedin_url: p.linkedin,
        website_url: p.website,
        date_of_birth: p.dob,
        gender: p.gender,
        nationality: p.nationality,
        willing_to_relocate: p.willingToRelocate,
        visa_status: p.visaStatus,
        notice_period: p.noticePeriod,
        has_driving_license: p.hasDrivingLicense,
        driving_license_type: p.drivingLicenseType,
        education_level: p.educationLevel,
        field_of_study: p.field,
        total_experience_years: p.years,
        desired_salary: p.desiredSalary,
        desired_salary_currency: p.currency,
      })),
    }));

  // 4. Child rows are replaced wholesale, so a re-run does not stack duplicates.
  const ids = withIds.map((p) => p.id);
  for (const table of ["work_experience", "education", "job_seeker_skills", "job_seeker_languages", "job_seeker_certifications"]) {
    for (let i = 0; i < ids.length; i += 60) {
      const slice = ids.slice(i, i + 60);
      await rest(`${table}?profile_id=in.(${slice.join(",")})`, { method: "DELETE" });
    }
  }
  console.log("cleared old child rows");

  await chunked("experience", withIds.flatMap((p) => p.history.map((h) => ({ profile_id: p.id, ...h }))),
    (batch) => rest("work_experience", { method: "POST", body: batch }), 200);

  await chunked("education", withIds.flatMap((p) => p.education.map((e) => ({ profile_id: p.id, ...e }))),
    (batch) => rest("education", { method: "POST", body: batch }), 200);

  await chunked("skills links", withIds.flatMap((p) => p.skills.map((s) => ({ profile_id: p.id, skill_id: byName.get(s.toLowerCase()) }))),
    (batch) => rest("job_seeker_skills", { method: "POST", body: batch }), 300);

  await chunked("languages links", withIds.flatMap((p) => p.languages.map((l) => ({ profile_id: p.id, language_id: langBy.get(l.name.toLowerCase()), level: l.level }))),
    (batch) => rest("job_seeker_languages", { method: "POST", body: batch }), 300);

  const certLinks = withIds.flatMap((p) => p.certs.map((c) => ({ profile_id: p.id, certification_id: certBy.get(c.toLowerCase()) })));
  if (certLinks.length) {
    await chunked("certification links", certLinks,
      (batch) => rest("job_seeker_certifications", { method: "POST", body: batch }), 300);
  }

  // 5. The CVs themselves. This is the part that makes "View CV" mean anything.
  let done = 0;
  for (const p of withIds) {
    await uploadCv(p, p.id);
    done++;
    if (done % 20 === 0 || done === withIds.length) process.stdout.write(`\rCVs: ${done}/${withIds.length}   `);
  }
  process.stdout.write("\n");

  console.log("done");
})().catch((e) => { console.error("\nFAILED:", e.message); process.exit(1); });
