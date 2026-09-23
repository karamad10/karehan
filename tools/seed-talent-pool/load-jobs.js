// Rewrites the seeded employers and their vacancies in place.
//
// In place matters: 1,746 applications, invites and message threads point at
// these job ids. Replacing the rows would throw all of that away, so the
// existing ids are updated one by one and only the shortfall is inserted.
const { buildJobFor, COMPANIES, ABOUT } = require("./jobs");

const URL = "https://mosozzwqubqrbarrpijn.supabase.co";
const KEY = process.env.SERVICE_KEY;
if (!KEY) throw new Error("SERVICE_KEY is required");

async function rest(path, { method = "GET", body, prefer } = {}) {
  const res = await fetch(`${URL}/rest/v1/${path}`, {
    method,
    headers: {
      apikey: KEY,
      Authorization: `Bearer ${KEY}`,
      "Content-Type": "application/json",
      Prefer: prefer ?? "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text.slice(0, 400)}`);
  return text ? JSON.parse(text) : null;
}

(async () => {
  // 1. Employers. There are 36 seeded employer profiles and 36 companies.
  const employerProfiles = await rest(
    "profiles?select=id,full_name&is_test_data=eq.true&role=eq.employer&order=id.asc",
  );
  console.log(`employers found: ${employerProfiles.length}`);

  const companyFor = (i) => COMPANIES[i % COMPANIES.length];
  const employerRows = employerProfiles.map((p, i) => {
    const [name, sectorKey, city, industry, size] = companyFor(i);
    const country = {
      Dubai: "United Arab Emirates", "Abu Dhabi": "United Arab Emirates", Sharjah: "United Arab Emirates",
      Riyadh: "Saudi Arabia", Jeddah: "Saudi Arabia", Dammam: "Saudi Arabia", "Al Khobar": "Saudi Arabia",
      Doha: "Qatar", "Kuwait City": "Kuwait", Manama: "Bahrain", Muscat: "Oman", Amman: "Jordan",
    }[city];
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return {
      profile_id: p.id,
      company_name: name,
      industry,
      size,
      website: `https://www.${slug.replace(/-/g, "")}.example.com`,
      hq_location: `${city}, ${country}`,
      description: ABOUT[sectorKey]({ name, city, country }),
      contact_name: "Talent Acquisition",
      contact_email: `careers@${slug.replace(/-/g, "")}.example.com`,
      email_domain_verified: i % 3 !== 0,
      license_verified: i % 4 !== 0,
      career_page_enabled: i % 2 === 0,
      career_page_slug: slug,
      career_page_headline: `Careers at ${name}`,
      career_page_intro: ABOUT[sectorKey]({ name, city, country }),
      account_kind: "company",
    };
  });

  await rest("employer_profiles?on_conflict=profile_id", {
    method: "POST",
    body: employerRows,
    prefer: "return=minimal,resolution=merge-duplicates",
  });
  // The employer's display name is on `profiles`, and it still said
  // "[TEST] Pearl Logistics Hiring".
  for (const row of employerRows) {
    await rest(`profiles?id=eq.${row.profile_id}`, {
      method: "PATCH",
      body: { full_name: `${row.company_name} Hiring Team` },
      prefer: "return=minimal",
    });
  }
  console.log(`employers rewritten: ${employerRows.length}`);

  // 2. Jobs, rewritten in place and kept with the employer they already have.
  const existing = await rest("jobs?select=id,employer_id&is_test_data=eq.true&order=id.asc&limit=1000");
  console.log(`existing seeded jobs: ${existing.length}`);

  const COUNTRY_OF = {
    Dubai: "United Arab Emirates", "Abu Dhabi": "United Arab Emirates", Sharjah: "United Arab Emirates",
    Riyadh: "Saudi Arabia", Jeddah: "Saudi Arabia", Dammam: "Saudi Arabia", "Al Khobar": "Saudi Arabia",
    Doha: "Qatar", "Kuwait City": "Kuwait", Manama: "Bahrain", Muscat: "Oman", Amman: "Jordan",
  };
  const employerByProfile = new Map(employerProfiles.map((p, i) => {
    const [name, sectorKey, city] = COMPANIES[i % COMPANIES.length];
    const country = COUNTRY_OF[city];
    const currency = { "United Arab Emirates": "AED", "Saudi Arabia": "SAR", Qatar: "QAR", Kuwait: "KWD", Bahrain: "BHD", Oman: "OMR", Jordan: "JOD" }[country];
    return [p.id, { id: p.id, name, sectorKey, city, country, currency }];
  }));

  let done = 0;
  const patch = async (row, i) => {
    const employer = employerByProfile.get(row.employer_id);
    if (!employer) return;
    const job = buildJobFor(employer, i);
    // `status`, `is_featured` and `employer_id` are all left exactly as they
    // are: each is gated by a plan-limit trigger, and the values already there
    // are the ones that satisfy it.
    await rest(`jobs?id=eq.${row.id}`, { method: "PATCH", body: job, prefer: "return=minimal" });
    done++;
    if (done % 50 === 0 || done === existing.length) process.stdout.write(`\rjobs rewritten: ${done}/${existing.length}   `);
  };
  for (let i = 0; i < existing.length; i += 10) {
    await Promise.all(existing.slice(i, i + 10).map((row, k) => patch(row, i + k)));
  }
  process.stdout.write("\n");

  console.log("done");
})().catch((e) => { console.error("\nFAILED:", e.message); process.exit(1); });
