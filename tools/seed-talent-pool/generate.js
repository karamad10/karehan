// Builds the seeded talent pool: a whole person at a time, so nothing
// contradicts anything else. Deterministic — same seed, same people — so a
// re-run repairs rather than duplicates.
const D = require("./data");

// ── deterministic RNG ────────────────────────────────────────────────────────
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeRng(seed) {
  const r = mulberry32(seed);
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const int = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const chance = (p) => r() < p;
  const weighted = (rows) => {
    const total = rows.reduce((s, x) => s + x.w, 0);
    let n = r() * total;
    for (const row of rows) { n -= row.w; if (n <= 0) return row.v; }
    return rows[rows.length - 1].v;
  };
  const sample = (arr, n) => {
    const copy = arr.slice();
    // Fixed up front: recomputing it inside the loop shrinks the target as the
    // pool is consumed, so asking for 4 of 5 quietly returned 3.
    const want = Math.min(n, copy.length);
    const out = [];
    while (out.length < want) {
      out.push(copy.splice(Math.floor(r() * copy.length), 1)[0]);
    }
    return out;
  };
  return { r, pick, int, chance, weighted, sample };
}

// ── helpers ──────────────────────────────────────────────────────────────────
function roundSalary(aed, currency) {
  const raw = aed * D.FX[currency];
  if (D.FINE_CURRENCIES.has(currency)) return Math.round(raw / 10) * 10;
  if (currency === "EGP") return Math.round(raw / 500) * 500;
  return Math.round(raw / 250) * 250;
}

const SENIORITY = [
  { key: "entry", w: 26, expLo: 0, expHi: 3, payLo: 4500, payHi: 11000 },
  { key: "mid", w: 38, expLo: 3, expHi: 8, payLo: 11000, payHi: 22000 },
  { key: "senior", w: 27, expLo: 8, expHi: 16, payLo: 22000, payHi: 40000 },
  { key: "executive", w: 9, expLo: 14, expHi: 28, payLo: 40000, payHi: 85000 },
];

const BIO_SHAPES = [
  (p) => `${p.seniorityWord} ${p.roleLower} with ${p.years} years in ${p.sectorLower}, currently based in ${p.city}. ${p.strength} ${p.looking}`,
  (p) => `${p.roleTitle} working across ${p.countryArticled} and the wider Gulf. ${p.strength} ${p.looking}`,
  (p) => `${p.years} years in ${p.sectorLower}, most recently as ${p.article} ${p.roleLower} at ${p.lastCompany}. ${p.strength} ${p.looking}`,
  (p) => `${p.nationality} ${p.roleLower} based in ${p.city}. ${p.strength} ${p.looking}`,
  (p) => `${p.years} years of ${p.sectorLower} experience in ${p.countryArticled}. ${p.strength} ${p.looking}`,
];

const STRENGTHS = {
  technology: ["Comfortable owning a service end to end, from schema to on-call.", "Strongest on the backend, but happy to take a feature the whole way.", "Has shipped to both App Store and Play, in Arabic and English.", "Spends as much time on tests and observability as on features.", "Has migrated a production system without downtime, twice."],
  design: ["Designs for Arabic and English, right to left included.", "Brings research into the room rather than reporting it afterwards.", "Has built and maintained a design system other teams actually use.", "Works close to engineering and ships what was drawn.", "Prototypes early and throws most of them away."],
  healthcare: ["Licensed and currently practising, with the paperwork in order.", "Used to high-volume wards and night rotations.", "Trains junior staff as part of the day job.", "Calm in emergencies and precise in documentation.", "Has worked in both public and private hospitals in the region."],
  finance: ["Closes month end without drama.", "Has taken a set of books through a clean external audit.", "Strong on IFRS and on explaining it to people who are not accountants.", "Builds the model and then defends the assumptions.", "Has handled VAT from registration through to filing."],
  sales: ["Carries a number and has hit it.", "Builds the pipeline rather than waiting for it.", "Works the whole GCC, in Arabic and English.", "Comfortable in front of procurement and in front of founders.", "Has grown an account from pilot to seven figures."],
  hospitality: ["Five-star trained, with the service standards to match.", "Has opened a property from pre-opening to first guest.", "Keeps a floor calm on a full house.", "Fluent with guests in Arabic and English.", "Has run a team of thirty across three shifts."],
  construction: ["Site-based, not desk-based.", "Has delivered a project on a fixed-price contract and kept the margin.", "Fluent in the paperwork: RFIs, variations, payment applications.", "Knows local authority approvals and how long they really take.", "Safety record is the thing they are proudest of."],
  logistics: ["Has kept a supply chain moving through a port backlog.", "Knows GCC customs paperwork by heart.", "Cut inventory holding without cutting availability.", "Runs a warehouse on numbers, not on habit.", "Has negotiated freight rates down twice in a rising market."],
  hr: ["Has hired at volume without lowering the bar.", "Knows the labour law in more than one GCC country.", "Handles the difficult conversations rather than escalating them.", "Built an onboarding process people actually finish.", "Has run payroll for several hundred staff across two countries."],
  education: ["Teaches to the curriculum without teaching to the test.", "Has taken a cohort through inspection and come out well.", "Differentiates for a class where English is a second language.", "Mentors newly qualified teachers.", "Keeps parents informed before there is a problem."],
  retail: ["Has turned around an underperforming store.", "Knows the stock file as well as the shop floor.", "Builds a team that stays through the season.", "Merchandises to the numbers and to the window.", "Has run a flagship through Ramadan and Eid trading."],
  legal: ["Drafts commercially, not defensively.", "Has taken a dispute to settlement without litigation.", "Knows where the regulator actually looks.", "Comfortable as the only lawyer in the business.", "Has built a compliance function from nothing."],
  energy: ["Has commissioned a plant and then run it.", "Puts process safety ahead of schedule, and can argue why.", "Strong on root cause, not on blame.", "Has worked shutdowns and turnarounds.", "Reads a P&ID faster than a spreadsheet."],
  media: ["Turns a brief around fast without turning in something generic.", "Writes and edits in Arabic and English.", "Has run a channel from zero to a real audience.", "Shoots, cuts and delivers without a crew when needed.", "Understands what a platform rewards this month."],
};

// Kept sector-neutral on purpose: "looking for a team that ships" is a
// sentence a nurse or a quantity surveyor would never write about themselves.
const LOOKING = [
  "Open to a new role in the GCC.",
  "Open to relocation for the right role.",
  "Looking for more ownership than the current role allows.",
  "Open to hearing about roles with a clear growth path.",
  "Looking to move to a larger organisation.",
  "Looking to move somewhere smaller, with more scope.",
  "Available at short notice.",
  "Not actively looking, but open to the right conversation.",
  "Looking for a permanent move rather than another contract.",
];

function seniorityWord(key) {
  return { entry: "Early-career", mid: "Mid-level", senior: "Senior", executive: "Executive-level" }[key];
}

function article(word) {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

function educationLevelFor(rng, sector, seniority) {
  // Roles that legally or practically require a degree never come back as
  // "high school", which the old seed did for nurses and engineers.
  const degreeRequired = ["healthcare", "legal", "energy", "construction", "education", "finance"].includes(sector.key);
  if (degreeRequired) {
    if (seniority === "executive") return rng.weighted([{ v: "masters", w: 5 }, { v: "bachelors", w: 4 }, { v: "phd", w: 1 }]);
    if (seniority === "senior") return rng.weighted([{ v: "bachelors", w: 6 }, { v: "masters", w: 4 }]);
    return rng.weighted([{ v: "bachelors", w: 7 }, { v: "diploma", w: 2 }, { v: "masters", w: 1 }]);
  }
  if (seniority === "executive") return rng.weighted([{ v: "bachelors", w: 5 }, { v: "masters", w: 5 }]);
  if (seniority === "entry") return rng.weighted([{ v: "bachelors", w: 5 }, { v: "diploma", w: 3 }, { v: "high_school", w: 2 }]);
  return rng.weighted([{ v: "bachelors", w: 6 }, { v: "diploma", w: 2 }, { v: "masters", w: 2 }]);
}

function noticeFor(rng, seniority) {
  if (seniority === "executive") return rng.weighted([{ v: "3_months", w: 6 }, { v: "2_months", w: 3 }, { v: "1_month", w: 1 }]);
  if (seniority === "senior") return rng.weighted([{ v: "2_months", w: 4 }, { v: "1_month", w: 4 }, { v: "3_months", w: 2 }]);
  return rng.weighted([{ v: "1_month", w: 5 }, { v: "immediate", w: 2 }, { v: "15_days", w: 2 }, { v: "2_months", w: 1 }]);
}

function visaFor(rng, nat, country) {
  if (nat.citizenOf === country) return "own_visa";
  // A GCC citizen works anywhere in the bloc without sponsorship.
  if (nat.citizenOf && D.GCC.has(country)) return "own_visa";
  if (nat.citizenOf) return rng.weighted([{ v: "own_visa", w: 6 }, { v: "transferable", w: 4 }]);
  return rng.weighted([
    { v: "transferable", w: 5 }, { v: "own_visa", w: 3 },
    { v: "needs_sponsorship", w: 2 }, { v: "visit_visa", w: 1 },
  ]);
}

function phoneFor(rng, country) {
  const prefix = {
    "United Arab Emirates": ["+9715"], "Saudi Arabia": ["+9665"], Qatar: ["+9743", "+9745"],
    Kuwait: ["+9655", "+9656"], Bahrain: ["+9733"], Oman: ["+9689"], Egypt: ["+2010"], Jordan: ["+9627"],
  }[country] || ["+9715"];
  const p = rng.pick(prefix);
  const digits = 12 - p.length + 1;
  let out = "";
  for (let i = 0; i < digits; i++) out += rng.int(0, 9);
  return p + out;
}

function slugName(name) {
  return name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z]+/g, ".").replace(/^\.|\.$/g, "");
}

function buildPerson(index, seed) {
  const rng = makeRng(seed + index * 7919);

  const nationalityRow = rng.weighted(D.NATIONALITIES.map(([n, w, pool, arabic, citizenOf]) => ({
    v: { name: n, pool, arabic, citizenOf }, w,
  })));
  const cityRow = rng.weighted(D.CITIES.map(([city, country, currency, w]) => ({ v: { city, country, currency }, w })));
  const sector = rng.weighted(D.SECTORS.map((s) => ({ v: s, w: s.weight })));
  const sen = rng.weighted(SENIORITY.map((s) => ({ v: s, w: s.w })));

  const gender = rng.weighted([{ v: "male", w: 58 }, { v: "female", w: 40 }, { v: "prefer_not_to_say", w: 2 }]);
  const namePool = D.NAMES[nationalityRow.pool];
  const firstPool = gender === "female" ? namePool.female : namePool.male;
  const first = rng.pick(firstPool);
  // Gulf surnames are national, not regional.
  const last = rng.pick((namePool.lastBy && namePool.lastBy[nationalityRow.name]) || namePool.last);
  const fullName = `${first} ${last}`;

  const years = rng.int(sen.expLo, sen.expHi);
  const age = Math.min(64, 22 + years + rng.int(0, 5));
  const dob = `${new Date().getFullYear() - age}-${String(rng.int(1, 12)).padStart(2, "0")}-${String(rng.int(1, 28)).padStart(2, "0")}`;

  const roleTitle = rng.pick(sector.roles[sen.key]);
  const educationLevel = educationLevelFor(rng, sector, sen.key);
  const field = rng.pick(sector.fields);

  const payAed = Math.round(rng.int(sen.payLo, sen.payHi) * sector.pay);
  const desiredSalary = roundSalary(payAed, cityRow.currency);

  const skills = rng.sample(sector.skills, rng.int(5, 10));
  const certs = rng.chance(0.55) ? rng.sample(sector.certs, rng.int(1, 2)) : [];

  // Work history: newest first, walking backwards through time.
  const history = [];
  let remaining = years;
  let endYear = new Date().getFullYear();
  const companies = rng.sample(sector.companies, 4);
  // Drawn without replacement: the same sentence under two different jobs is
  // the tell that a CV was generated rather than written.
  const notes = rng.sample(STRENGTHS[sector.key], 5);
  const rung = { entry: ["entry"], mid: ["mid", "entry"], senior: ["senior", "mid", "entry"], executive: ["executive", "senior", "mid", "entry"] };
  const ladder = rung[sen.key].concat(["entry", "entry"]);
  let slot = 0;
  while (remaining > 0 && history.length < 4) {
    const stint = Math.min(remaining, history.length === 0 ? rng.int(1, 5) : rng.int(1, 4));
    if (stint <= 0) break;
    const startYear = endYear - stint;
    const level = ladder[Math.min(slot, ladder.length - 1)];
    const title = history.length === 0 ? roleTitle : rng.pick(sector.roles[level]);
    history.push({
      title,
      company: companies[history.length % companies.length],
      start_date: `${startYear}-${String(rng.int(1, 12)).padStart(2, "0")}-01`,
      end_date: history.length === 0 ? null : `${endYear}-${String(rng.int(1, 12)).padStart(2, "0")}-01`,
      is_current: history.length === 0,
      description: notes[history.length],
    });
    remaining -= stint;
    endYear = startYear;
    slot++;
  }
  if (history.length === 0) {
    history.push({
      title: roleTitle, company: companies[0],
      start_date: `${new Date().getFullYear()}-01-01`, end_date: null, is_current: true,
      description: notes[0],
    });
  }

  // Education, finishing before the career started.
  const gradYear = new Date().getFullYear() - years - rng.int(0, 2);
  const education = [{
    institution: rng.pick(D.UNIVERSITIES[nationalityRow.pool]),
    degree: D.DEGREE_BY_LEVEL[educationLevel],
    field_of_study: field,
    start_year: gradYear - (educationLevel === "diploma" ? 2 : educationLevel === "high_school" ? 3 : 4),
    end_year: gradYear,
  }];
  if ((educationLevel === "masters" || educationLevel === "phd") && rng.chance(0.85)) {
    education.push({
      institution: rng.pick(D.UNIVERSITIES[nationalityRow.pool]),
      degree: "Bachelor of Science",
      field_of_study: field,
      start_year: gradYear - 6,
      end_year: gradYear - 2,
    });
  }

  // Languages.
  const languages = [];
  if (nationalityRow.arabic) languages.push({ name: "Arabic", level: "native" });
  languages.push({ name: "English", level: rng.weighted([{ v: "fluent", w: 6 }, { v: "conversational", w: 3 }, { v: "native", w: 1 }]) });
  const mothers = D.MOTHER_TONGUE[nationalityRow.name];
  if (mothers) {
    const mother = rng.pick(mothers);
    if (!languages.some((l) => l.name === mother)) languages.push({ name: mother, level: "native" });
  }
  if (!nationalityRow.arabic && rng.chance(0.35)) languages.push({ name: "Arabic", level: rng.pick(["basic", "conversational"]) });

  const bioVars = {
    seniorityWord: seniorityWord(sen.key),
    roleTitle,
    roleLower: roleTitle.replace(/^(Senior|Junior|Assistant|Graduate|Associate)\s+/i, "").toLowerCase(),
    sectorLower: sector.label.toLowerCase(),
    years,
    city: cityRow.city,
    country: cityRow.country,
    nationality: nationalityRow.name,
    lastCompany: history[0].company,
    countryArticled: ["United Arab Emirates"].includes(cityRow.country) ? `the ${cityRow.country}` : cityRow.country,
    strength: notes[4] || notes[notes.length - 1],
    looking: rng.pick(LOOKING),
  };
  bioVars.article = article(bioVars.roleLower);
  const bio = rng.pick(BIO_SHAPES)(bioVars);

  // A real pool is not uniformly complete; some people never finish a profile.
  const completeness = rng.weighted([
    { v: 100, w: 5 }, { v: rng.int(85, 99), w: 4 }, { v: rng.int(60, 84), w: 3 }, { v: rng.int(35, 59), w: 1 },
  ]);

  const handle = slugName(fullName);
  return {
    index,
    fullName,
    gender,
    nationality: nationalityRow.name,
    city: cityRow.city,
    country: cityRow.country,
    location: `${cityRow.city}, ${cityRow.country}`,
    currency: cityRow.currency,
    sector,
    seniority: sen.key,
    roleTitle,
    headline: roleTitle,
    bio,
    years,
    dob,
    educationLevel,
    field,
    desiredSalary,
    skills,
    certs,
    languages,
    history,
    education,
    visaStatus: visaFor(rng, nationalityRow, cityRow.country),
    noticePeriod: noticeFor(rng, sen.key),
    willingToRelocate: rng.chance(0.55),
    ...(() => {
      // One roll, not two: rolling separately produced "has a licence: no,
      // licence type: UAE Light Vehicle" and, on the CV, "Driving licence: null".
      const has = rng.chance(0.62);
      return {
        hasDrivingLicense: has,
        drivingLicenseType: has
          ? rng.pick(["UAE Light Vehicle", "KSA Private", "GCC Light Vehicle", "International Driving Permit", "Heavy Vehicle"])
          : null,
      };
    })(),
    phone: phoneFor(rng, cityRow.country),
    linkedin: `https://www.linkedin.com/in/${handle}-${String(index).padStart(3, "0")}`,
    website: rng.chance(0.18) ? `https://${handle.replace(/\./g, "")}.example.com` : null,
    completeness,
    // Recency drives the default sort and the "last active" filter; a pool
    // where everyone was last seen at the same moment sorts arbitrarily.
    lastActiveAt: new Date(Date.now() - rng.int(0, 90) * 86400000 - rng.int(0, 86400) * 1000).toISOString(),
    email: `${handle}.${String(index).padStart(3, "0")}@talentsouq.test`,
  };
}

function generate(count, seed = 20260922) {
  const people = [];
  const seen = new Set();
  for (let i = 1; people.length < count; i++) {
    const p = buildPerson(i, seed);
    // Two people with the same name in a pool this size looks like a bug even
    // when it is not, so names are kept unique.
    if (seen.has(p.fullName)) continue;
    seen.add(p.fullName);
    p.index = people.length + 1;
    p.email = `${slugName(p.fullName)}.${String(p.index).padStart(3, "0")}@talentsouq.test`;
    p.linkedin = `https://www.linkedin.com/in/${slugName(p.fullName)}-${String(p.index).padStart(3, "0")}`;
    people.push(p);
  }
  return people;
}

module.exports = { generate, makeRng, roundSalary, SENIORITY };
