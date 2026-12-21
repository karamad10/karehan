// Test fixtures over HTTP, for test runners that can only make HTTP calls
// (Maestro flows) and for Node tests that want the same helpers.
//
// Mounted by server.mjs at /__fixtures/* ONLY when it is given a LOCAL Supabase
// URL and service-role key (scripts/e2e.sh does this). It refuses any other URL,
// so it can never create or read data in production.
//
//   POST /__fixtures/user  {role: "job_seeker"|"employer"|"admin", confirmed?: true, name?, emailPrefix?}
//        -> {id, email, password}
//   POST /__fixtures/job   {employerId, title?, status?}   -> {id}
//   GET  /__fixtures/mail?to=<email>   latest email Supabase sent that address
//        -> {subject, text, links: [...], code}   (404 until it arrives)
//   GET  /__fixtures/rows?table=<t>&<column>=<value>[&select=a,b]   service-role read
//   POST /__fixtures/delete-user {id}   remove a user created by a test

export const PASSWORD = "E2e-Passw0rd!";
const LOCAL = /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/?$/;

export function createFixtures({ supabaseUrl, serviceKey, mailpitUrl = "http://127.0.0.1:54324" }) {
  if (!supabaseUrl || !serviceKey) return null;
  if (!LOCAL.test(supabaseUrl)) throw new Error(`fixtures refuse non-local Supabase: ${supabaseUrl}`);
  const base = supabaseUrl.replace(/\/+$/, "");
  const headers = { apikey: serviceKey, authorization: `Bearer ${serviceKey}`, "content-type": "application/json" };
  let counter = 0;

  async function call(path, init = {}) {
    const res = await fetch(base + path, { ...init, headers: { ...headers, ...(init.headers ?? {}) } });
    const text = await res.text();
    const body = text ? JSON.parse(text) : null;
    if (!res.ok) throw Object.assign(new Error(`${init.method ?? "GET"} ${path} -> ${res.status}: ${text}`), { status: res.status });
    return body;
  }

  async function user({ role = "job_seeker", confirmed = true, name, emailPrefix = "e2e" } = {}) {
    const signupRole = role === "admin" ? "job_seeker" : role;
    const email = `${emailPrefix}-${role.replace("_", "-")}-${Date.now()}-${++counter}@talentsouq.test`;
    const created = await call("/auth/v1/admin/users", {
      method: "POST",
      body: JSON.stringify({
        email,
        password: PASSWORD,
        email_confirm: confirmed,
        user_metadata: { role: signupRole, full_name: name ?? `E2E ${role} ${counter}` },
      }),
    });
    const id = created.id;
    // Mark every fixture as test data, exactly like seeded and monitor accounts.
    await call(`/rest/v1/profiles?id=eq.${id}`, {
      method: "PATCH",
      headers: { prefer: "return=minimal" },
      body: JSON.stringify(role === "admin" ? { is_test_data: true, role: "admin" } : { is_test_data: true }),
    });
    return { id, email, password: PASSWORD };
  }

  async function job({ employerId, title = "E2E Product Designer", status = "active" }) {
    const [row] = await call("/rest/v1/jobs?select=id", {
      method: "POST",
      headers: { prefer: "return=representation" },
      body: JSON.stringify({
        employer_id: employerId,
        title,
        employment_type: "full_time",
        location_mode: "remote",
        description: "Created by an end-to-end test.",
        application_deadline: "2999-01-01",
        status,
        is_test_data: true,
      }),
    });
    return { id: row.id };
  }

  async function mail(to) {
    const search = await (await fetch(`${mailpitUrl}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}&limit=1`)).json();
    const latest = search?.messages?.[0];
    if (!latest) return null;
    const message = await (await fetch(`${mailpitUrl}/api/v1/message/${latest.ID}`)).json();
    const text = `${message.Text ?? ""}\n${message.HTML ?? ""}`;
    const links = [...new Set((text.match(/https?:\/\/[^\s"'<>]+/g) ?? []).map((l) => l.replace(/&amp;/g, "&")))];
    const code = (message.Text ?? "").match(/\b(\d{6})\b/)?.[1] ?? null;
    return { subject: message.Subject, text: message.Text ?? "", links, code };
  }

  async function rows(table, query) {
    const params = new URLSearchParams();
    params.set("select", query.select ?? "*");
    for (const [key, value] of Object.entries(query)) {
      if (key !== "select" && key !== "table") params.set(key, `eq.${value}`);
    }
    return call(`/rest/v1/${encodeURIComponent(table)}?${params}`);
  }

  async function deleteUser(id) {
    await call(`/auth/v1/admin/users/${id}`, { method: "DELETE" });
    return { deleted: id };
  }

  /** Route an HTTP request; returns [status, body] or null when the path isn't a fixture route. */
  async function handle(method, url, body) {
    const route = url.pathname.replace(/^\/__fixtures\/?/, "");
    try {
      if (method === "POST" && route === "user") return [200, await user(body ?? {})];
      if (method === "POST" && route === "job") return [200, await job(body ?? {})];
      if (method === "GET" && route === "mail") {
        const found = await mail(url.searchParams.get("to") ?? "");
        return found ? [200, found] : [404, { error: "no email yet" }];
      }
      if (method === "GET" && route === "rows") {
        const query = Object.fromEntries(url.searchParams);
        return [200, await rows(query.table, query)];
      }
      if (method === "POST" && route === "delete-user") return [200, await deleteUser(body?.id)];
      return [404, { error: `unknown fixture route ${method} ${route}` }];
    } catch (error) {
      return [error.status && error.status < 500 ? error.status : 500, { error: String(error.message ?? error) }];
    }
  }

  return { user, job, mail, rows, deleteUser, handle };
}
