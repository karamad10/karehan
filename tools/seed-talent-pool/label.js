// Records each seeded candidate's sector on the profile row, so the
// application/invite realignment can be done in one SQL statement instead of
// 1,746 round trips.
const { generate } = require("./generate");
const KEY = process.env.SERVICE_KEY;
const BASE = "https://mosozzwqubqrbarrpijn.supabase.co/rest/v1/";
const idFor = (i) => `00000000-0000-0000-0002-${String(i).padStart(12, "0")}`;

(async () => {
  const people = generate(300).map((p, i) => ({
    id: idFor(i + 1),
    email: p.email,
    full_name: p.fullName,
    role: "job_seeker",
    is_test_data: true,
    test_data_label: `seed:sector:${p.sector.label}`,
  }));
  for (let i = 0; i < people.length; i += 100) {
    const res = await fetch(`${BASE}profiles?on_conflict=id`, {
      method: "POST",
      headers: {
        apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json",
        Prefer: "return=minimal,resolution=merge-duplicates",
      },
      body: JSON.stringify(people.slice(i, i + 100)),
    });
    if (!res.ok) throw new Error(await res.text());
  }
  console.log("labelled", people.length);
})();
