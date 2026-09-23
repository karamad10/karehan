// Rewrites the seeded employers and their vacancies.
//
// Before: 450 jobs sharing TWO descriptions, titles like "[TEST] Design
// Coordinator 002", a Dubai role priced in KWD, and an entry-level job quoted
// at 8,250–31,250. The board is the first thing anyone sees, so it was also the
// most visible thing wrong with the account.
const D = require("./data");
const { makeRng, roundSalary } = require("./generate");

const COMPANIES = [
  // name, sector key, city index into D.CITIES by name, industry, size
  ["Pearl Logistics", "logistics", "Dubai", "Logistics & Supply Chain", "201-500"],
  ["Falcon Fintech", "technology", "Dubai", "Financial Technology", "51-200"],
  ["Oasis Health Group", "healthcare", "Abu Dhabi", "Healthcare", "501-1000"],
  ["Nakhla Hospitality", "hospitality", "Dubai", "Hospitality", "1000+"],
  ["Khatt Design Studio", "design", "Dubai", "Design & Branding", "11-50"],
  ["Sahara Construct", "construction", "Riyadh", "Construction", "1000+"],
  ["Gulf Bridge Engineering", "construction", "Doha", "Engineering", "201-500"],
  ["Mizan Capital", "finance", "Dubai", "Financial Services", "51-200"],
  ["Barakah Foods", "retail", "Jeddah", "FMCG & Retail", "501-1000"],
  ["Noor Energy Services", "energy", "Al Khobar", "Energy", "501-1000"],
  ["Maqam Education Group", "education", "Dubai", "Education", "201-500"],
  ["Waseet Recruitment", "hr", "Riyadh", "Human Resources", "11-50"],
  ["Shams Retail Group", "retail", "Kuwait City", "Retail", "1000+"],
  ["Anwar Legal Partners", "legal", "Dubai", "Legal Services", "11-50"],
  ["Qasr Media House", "media", "Riyadh", "Media & Production", "51-200"],
  ["Tayseer Bank", "finance", "Manama", "Banking", "1000+"],
  ["Lulua Clinics", "healthcare", "Muscat", "Healthcare", "51-200"],
  ["Marsa Shipping", "logistics", "Muscat", "Shipping", "201-500"],
  ["Diwan Technologies", "technology", "Riyadh", "Software", "201-500"],
  ["Samaa Airlines Services", "hospitality", "Doha", "Aviation Services", "1000+"],
  ["Hisn Security Systems", "technology", "Abu Dhabi", "Security Technology", "51-200"],
  ["Rawdah Property", "sales", "Dubai", "Real Estate", "201-500"],
  ["Zaytoun Restaurants", "hospitality", "Jeddah", "Food & Beverage", "501-1000"],
  ["Meethaq Insurance", "finance", "Kuwait City", "Insurance", "201-500"],
  ["Turath Museums Authority", "education", "Sharjah", "Culture & Heritage", "201-500"],
  ["Nahda Industries", "energy", "Dammam", "Manufacturing", "1000+"],
  ["Safwa Pharmaceuticals", "healthcare", "Amman", "Pharmaceuticals", "501-1000"],
  ["Khaleej Telecom", "technology", "Doha", "Telecommunications", "1000+"],
  ["Badr Automotive", "retail", "Riyadh", "Automotive", "501-1000"],
  ["Manar Consulting", "finance", "Dubai", "Management Consulting", "51-200"],
  ["Yaqeen Analytics", "technology", "Dubai", "Data & Analytics", "11-50"],
  ["Sidra Facilities Management", "construction", "Abu Dhabi", "Facilities Management", "1000+"],
  ["Aman Home Care", "healthcare", "Sharjah", "Home Healthcare", "51-200"],
  ["Rimal Tourism", "hospitality", "Muscat", "Travel & Tourism", "201-500"],
  ["Jood Furnishings", "retail", "Dubai", "Furniture & Interiors", "201-500"],
  ["Thimar Agritech", "energy", "Riyadh", "Agriculture Technology", "51-200"],
];

const ABOUT = {
  technology: (c) => `${c.name} builds software used across the Gulf. Small teams, short release cycles, and a product that real customers depend on every day.`,
  design: (c) => `${c.name} is a ${c.city} studio working on brand, product and motion for clients across the region, in Arabic and English.`,
  healthcare: (c) => `${c.name} operates clinics and services across ${c.country}, with a focus on patient experience and clinical standards.`,
  finance: (c) => `${c.name} serves corporate and retail clients across the GCC. Regulated, audited, and growing steadily rather than loudly.`,
  sales: (c) => `${c.name} sells and manages property across ${c.country}, with a team that works in Arabic, English and Hindi.`,
  hospitality: (c) => `${c.name} runs venues and services across ${c.country}, where service standards are the product.`,
  construction: (c) => `${c.name} delivers infrastructure and buildings across the region, from tender through to handover.`,
  logistics: (c) => `${c.name} moves freight through the Gulf's ports and across its borders, by sea, air and road.`,
  hr: (c) => `${c.name} places permanent and contract staff across the GCC, mostly for mid-market employers.`,
  education: (c) => `${c.name} teaches and trains across ${c.country}, with curricula in both Arabic and English.`,
  retail: (c) => `${c.name} operates stores and e-commerce across the Gulf, with a supply chain that has to keep up.`,
  legal: (c) => `${c.name} advises businesses on corporate, commercial and employment matters across the GCC.`,
  media: (c) => `${c.name} produces broadcast and digital content for audiences across the Arab world.`,
  energy: (c) => `${c.name} operates industrial plant and serves the energy sector across the Gulf.`,
};

// Job descriptions are assembled from the role rather than pasted, so 450
// vacancies read as 450 vacancies.
const INTRO = [
  (j) => `${j.company} is hiring ${j.article} ${j.titleLower} to join the ${j.team} team in ${j.city}.`,
  (j) => `We are looking for ${j.article} ${j.titleLower} in ${j.city} to work alongside our ${j.team} team.`,
  (j) => `${j.company} has an opening for ${j.article} ${j.titleLower}, based in ${j.city}.`,
  (j) => `An opportunity has come up for ${j.article} ${j.titleLower} at ${j.company} in ${j.city}.`,
];

const CONTEXT = {
  entry: "This is a role for someone early in their career. You will be given real work and the support to do it.",
  mid: "You will own your area day to day and work directly with the people who depend on it.",
  senior: "This is a senior role with real scope: you will set direction, not just execute it.",
  executive: "You will lead the function, own the numbers, and sit on the leadership team.",
};

const RESPONSIBILITIES = {
  technology: ["Design, build and maintain services in production", "Review colleagues' code and have yours reviewed", "Work with product to turn problems into shippable work", "Keep an eye on performance, cost and reliability", "Take part in the on-call rotation"],
  design: ["Take briefs from problem to shipped design", "Run research and bring findings back to the team", "Work in Arabic and English, including right-to-left layouts", "Contribute to and maintain the design system", "Present work to stakeholders and defend the reasoning"],
  healthcare: ["Deliver care to the standards set by the clinical governance framework", "Keep accurate and timely clinical records", "Work as part of a multidisciplinary team", "Support and mentor junior colleagues", "Follow infection control and safety protocols without exception"],
  finance: ["Own the month-end close for your area", "Prepare and review reconciliations and schedules", "Support the external audit with clean working papers", "Prepare budgets and rolling forecasts", "Make sure VAT and statutory filings are right and on time"],
  sales: ["Build and work a pipeline of qualified opportunities", "Own relationships with your accounts end to end", "Hit a quarterly revenue target", "Work with marketing on campaigns and follow-up", "Keep the CRM accurate enough to forecast from"],
  hospitality: ["Deliver service to brand standard on every shift", "Handle guest issues before they become complaints", "Lead and roster your section of the team", "Control cost, waste and stock in your area", "Meet health, safety and hygiene requirements every day"],
  construction: ["Run your section of the works on site, to programme", "Review drawings and raise RFIs before they become delays", "Manage subcontractors and verify their work", "Keep QA, QC and HSE records up to date", "Support valuations, variations and claims"],
  logistics: ["Plan and track shipments end to end", "Prepare and check customs and shipping documentation", "Work with carriers and negotiate on rate and lead time", "Keep stock accuracy above target", "Report on cost per shipment and on-time delivery"],
  hr: ["Run recruitment from brief to offer", "Advise managers on employee relations matters", "Keep records and contracts compliant with local labour law", "Run onboarding so new joiners are productive quickly", "Support payroll and benefits administration"],
  education: ["Plan and deliver lessons to the curriculum", "Assess, track and report on student progress", "Differentiate for a mixed-ability, multilingual class", "Communicate with parents regularly and early", "Contribute to the wider life of the school"],
  retail: ["Run the shop floor and hit the store's targets", "Manage stock, replenishment and shrinkage", "Recruit, roster and develop the store team", "Deliver the visual merchandising standards", "Own the customer experience in your store"],
  legal: ["Draft, review and negotiate commercial contracts", "Advise the business in plain language, not legalese", "Manage external counsel and keep spend under control", "Keep the compliance framework current", "Support on disputes and regulatory correspondence"],
  media: ["Produce content from brief to delivery", "Work to platform specifications and deadlines", "Collaborate with editorial, design and marketing", "Maintain the archive and asset library", "Keep output on brand, in Arabic and English"],
  energy: ["Operate and maintain plant safely and to specification", "Investigate faults and carry out root cause analysis", "Support shutdowns, turnarounds and commissioning", "Keep HSE and permit-to-work discipline", "Contribute to reliability and efficiency improvements"],
};

const REQUIREMENTS = {
  technology: ["Solid experience with at least one modern stack", "Comfortable with Git, code review and CI", "Able to reason about data models and APIs", "English; Arabic is useful but not required"],
  design: ["A portfolio of shipped work, not concepts", "Fluency in Figma and prototyping tools", "Experience designing in Arabic and English", "Able to explain a design decision without defensiveness"],
  healthcare: ["A valid licence to practise in the relevant emirate or country", "Relevant clinical qualification", "Experience in a comparable setting", "English; Arabic is a strong advantage"],
  finance: ["A degree in accounting, finance or a related field", "Progress towards or completion of a professional qualification", "Strong Excel and hands-on ERP experience", "Working knowledge of IFRS and regional VAT"],
  sales: ["A track record of hitting a target you can talk through", "Comfortable prospecting, not just managing accounts", "GCC market experience", "Arabic and English"],
  hospitality: ["Experience in a comparable property or outlet", "Food safety and hygiene certification where relevant", "Able to work shifts, weekends and peak season", "English; a second language is an advantage"],
  construction: ["A degree in a relevant engineering discipline", "GCC site experience", "Familiarity with FIDIC or comparable forms of contract", "Valid safety certification"],
  logistics: ["Experience in freight, warehousing or supply chain", "Familiarity with GCC customs procedures", "Strong Excel; ERP experience an advantage", "English; Arabic and Hindi useful"],
  hr: ["Experience across recruitment and employee relations", "Working knowledge of local labour law", "Discretion with confidential information", "CIPD, SHRM or equivalent is an advantage"],
  education: ["A recognised teaching qualification", "Experience with the relevant curriculum", "Experience teaching EAL learners", "Valid police clearance"],
  retail: ["Retail experience, ideally in a similar format", "Comfortable with targets and with stock accountability", "Able to work weekends and peak trading periods", "English; Arabic an advantage"],
  legal: ["A law degree and relevant post-qualification experience", "Commercial contract drafting experience", "Familiarity with GCC corporate and employment law", "Arabic drafting is a strong advantage"],
  media: ["A showreel or portfolio of delivered work", "Fluency in the relevant production tools", "Able to work to a deadline without supervision", "Arabic and English"],
  energy: ["A degree in a relevant engineering discipline", "Experience in an industrial or process environment", "Strong HSE discipline", "Willing to work rotations or shifts where required"],
};

const CLOSERS = [
  (j) => `We offer a competitive package, medical cover and annual leave in line with ${j.country} labour law.`,
  () => "Package includes medical insurance, annual flights and an end-of-service benefit.",
  () => "This is a permanent position with a structured review and progression process.",
  (j) => `Applications are reviewed as they arrive, so early applications get seen first.`,
];

const TEAMS = {
  technology: "engineering", design: "design", healthcare: "clinical", finance: "finance",
  sales: "commercial", hospitality: "operations", construction: "projects", logistics: "operations",
  hr: "people", education: "academic", retail: "store operations", legal: "legal",
  media: "production", energy: "operations",
};

function article(word) {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

const SENIORITY_PAY = {
  entry: [5000, 11000], mid: [11000, 22000], senior: [22000, 42000], executive: [42000, 90000],
};

/**
 * One vacancy for a given employer.
 *
 * The employer is passed in rather than chosen here because a job cannot be
 * moved between employers: `jobs.employer_id` is what the plan limits, the
 * applications and the message threads all hang off, and reassigning it round
 * robin tripped "the free plan allows up to 2 active jobs" on the first
 * employer that already had its two.
 */
function buildJobFor(employer, i, seed = 77001) {
  const rng = makeRng(seed + i * 104729);
  const sectorByKey = new Map(D.SECTORS.map((s) => [s.key, s]));
  const cityByName = new Map(D.CITIES.map(([city, country, currency]) => [city, { city, country, currency }]));
  const sector = sectorByKey.get(employer.sectorKey);
  const level = rng.weighted([
    { v: "entry", w: 25 }, { v: "mid", w: 40 }, { v: "senior", w: 27 }, { v: "executive", w: 8 },
  ]);
  const title = rng.pick(sector.roles[level]);

  const deskbound = ["technology", "design", "finance", "sales", "hr", "legal", "media"].includes(sector.key);
  const locationMode = deskbound
    ? rng.weighted([{ v: "on_site", w: 45 }, { v: "hybrid", w: 35 }, { v: "remote", w: 20 }])
    : rng.weighted([{ v: "on_site", w: 92 }, { v: "hybrid", w: 8 }]);

  const sameCountry = D.CITIES.filter(([, country]) => country === employer.country);
  const place = rng.chance(0.75) ? employer : cityByName.get(rng.pick(sameCountry)[0]);

  const [lo, hi] = SENIORITY_PAY[level];
  const baseLo = Math.round(rng.int(lo, Math.round(lo + (hi - lo) * 0.4)) * sector.pay);
  const baseHi = Math.round(baseLo * (1 + rng.r() * 0.35 + 0.1));

  const expMin = { entry: 0, mid: 3, senior: 7, executive: 12 }[level];
  const expMax = expMin + rng.int(2, 5);

  const vars = {
    company: employer.name, city: place.city, country: place.country,
    titleLower: title.toLowerCase(), team: TEAMS[sector.key],
  };
  vars.article = article(vars.titleLower);

  const pool = level === "entry"
    ? RESPONSIBILITIES[sector.key].filter((r) => !/^(Lead|Recruit|Own the|Set |Manage )/.test(r))
    : RESPONSIBILITIES[sector.key];
  const responsibilities = rng.sample(pool.length >= 3 ? pool : RESPONSIBILITIES[sector.key], rng.int(3, 5));
  const requirements = rng.sample(REQUIREMENTS[sector.key], rng.int(3, 4));

  const description = [
    rng.pick(INTRO)(vars), "",
    CONTEXT[level], "",
    "What you will do:",
    ...responsibilities.map((r) => `- ${r}`), "",
    "What we are looking for:",
    ...requirements.map((r) => `- ${r}`),
    expMin === 0 ? "- No prior experience required; training is provided" : `- ${expMin}+ years of relevant experience`,
    "",
    rng.pick(CLOSERS)(vars),
  ].join("\n");

  return {
    title,
    category: sector.label,
    employment_type: rng.weighted([
      { v: "full_time", w: 78 }, { v: "contract", w: 12 }, { v: "part_time", w: 6 }, { v: "freelance", w: 4 },
    ]),
    location_mode: locationMode,
    location_text: locationMode === "remote" ? `Remote — ${place.country}` : `${place.city}, ${place.country}`,
    salary_min: roundSalary(baseLo, place.currency),
    salary_max: roundSalary(baseHi, place.currency),
    salary_currency: place.currency,
    salary_period: "month",
    description,
    experience_level: level,
    experience_min: expMin,
    experience_max: expMax,
    education_level_required: rng.chance(0.55) ? rng.pick(["diploma", "bachelors", "bachelors", "masters"]) : null,
    application_deadline: new Date(Date.now() + rng.int(7, 90) * 86400000).toISOString().slice(0, 10),
    apply_url: rng.chance(0.07) ? `https://careers.${employer.name.toLowerCase().replace(/[^a-z]+/g, "")}.example.com/apply` : null,
    test_data_label: "seed:talent-pool-2026",
  };
}

function buildJobs(count, employerIds, seed = 77001) {
  const cityByName = new Map(D.CITIES.map(([city, country, currency]) => [city, { city, country, currency }]));
  const sectorByKey = new Map(D.SECTORS.map((s) => [s.key, s]));

  const employers = COMPANIES.map((c, i) => ({
    id: employerIds[i % employerIds.length],
    name: c[0], sectorKey: c[1], city: c[2], industry: c[3], size: c[4],
    ...cityByName.get(c[2]),
  }));

  const jobs = [];
  for (let i = 0; i < count; i++) {
    const rng = makeRng(seed + i * 104729);
    const employer = employers[i % employers.length];
    const sector = sectorByKey.get(employer.sectorKey);
    const level = rng.weighted([
      { v: "entry", w: 25 }, { v: "mid", w: 40 }, { v: "senior", w: 27 }, { v: "executive", w: 8 },
    ]);
    const title = rng.pick(sector.roles[level]);

    // Most vacancies sit at the employer's own base; some are elsewhere in the
    // same country, and a few are remote — but only where the work can be.
    // Rolling this uniformly advertised a remote commis chef and a remote
    // ward nurse.
    const deskbound = ["technology", "design", "finance", "sales", "hr", "legal", "media"].includes(sector.key);
    const locationMode = deskbound
      ? rng.weighted([{ v: "on_site", w: 45 }, { v: "hybrid", w: 35 }, { v: "remote", w: 20 }])
      : rng.weighted([{ v: "on_site", w: 92 }, { v: "hybrid", w: 8 }]);
    const sameCountry = D.CITIES.filter(([, country]) => country === employer.country);
    const place = rng.chance(0.75) ? employer : cityByName.get(rng.pick(sameCountry)[0]);

    const [lo, hi] = SENIORITY_PAY[level];
    const baseLo = Math.round(rng.int(lo, Math.round(lo + (hi - lo) * 0.4)) * sector.pay);
    const baseHi = Math.round(baseLo * (1 + rng.r() * 0.35 + 0.1));
    const salaryMin = roundSalary(baseLo, place.currency);
    const salaryMax = roundSalary(baseHi, place.currency);

    const expMin = { entry: 0, mid: 3, senior: 7, executive: 12 }[level];
    const expMax = expMin + rng.int(2, 5);

    const vars = {
      company: employer.name,
      city: place.city,
      country: place.country,
      titleLower: title.toLowerCase(),
      team: TEAMS[sector.key],
    };
    vars.article = article(vars.titleLower);

    // Nobody hires a commis chef to "lead and roster the team".
    const pool = level === "entry"
      ? RESPONSIBILITIES[sector.key].filter((r) => !/^(Lead|Recruit|Own the|Set |Manage )/.test(r))
      : RESPONSIBILITIES[sector.key];
    const responsibilities = rng.sample(pool.length >= 3 ? pool : RESPONSIBILITIES[sector.key], rng.int(3, 5));
    const requirements = rng.sample(REQUIREMENTS[sector.key], rng.int(3, 4));

    const description = [
      rng.pick(INTRO)(vars),
      "",
      CONTEXT[level],
      "",
      "What you will do:",
      ...responsibilities.map((r) => `- ${r}`),
      "",
      "What we are looking for:",
      ...requirements.map((r) => `- ${r}`),
      expMin === 0
        ? "- No prior experience required; training is provided"
        : `- ${expMin}+ years of relevant experience`,
      "",
      rng.pick(CLOSERS)(vars),
    ].join("\n");

    const status = rng.weighted([
      { v: "active", w: 78 }, { v: "paused", w: 7 }, { v: "closed", w: 10 }, { v: "draft", w: 5 },
    ]);

    const createdDaysAgo = rng.int(0, 120);
    jobs.push({
      employer_id: employer.id,
      title,
      category: sector.label,
      employment_type: rng.weighted([
        { v: "full_time", w: 78 }, { v: "contract", w: 12 }, { v: "part_time", w: 6 }, { v: "freelance", w: 4 },
      ]),
      location_mode: locationMode,
      location_text: locationMode === "remote" ? `Remote — ${place.country}` : `${place.city}, ${place.country}`,
      salary_min: salaryMin,
      salary_max: salaryMax,
      salary_currency: place.currency,
      salary_period: "month",
      description,
      experience_level: level,
      experience_min: expMin,
      experience_max: expMax,
      education_level_required: rng.chance(0.55)
        ? rng.pick(["diploma", "bachelors", "bachelors", "masters"]) : null,
      status,
      is_featured: rng.chance(0.08),
      application_deadline: new Date(Date.now() + rng.int(7, 90) * 86400000).toISOString().slice(0, 10),
      created_at: new Date(Date.now() - createdDaysAgo * 86400000).toISOString(),
      apply_url: rng.chance(0.07) ? `https://careers.${employer.name.toLowerCase().replace(/[^a-z]+/g, "")}.example.com/apply` : null,
      is_test_data: true,
      test_data_label: "seed:talent-pool-2026",
      hidden_by_admin: false,
      moderation_reason: null,
    });
  }
  return { jobs, employers };
}

module.exports = { buildJobs, buildJobFor, COMPANIES, ABOUT };
