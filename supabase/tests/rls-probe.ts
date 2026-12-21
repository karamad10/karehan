import { Client } from "pg";
import { createClient } from "@supabase/supabase-js";
import { SERVICE, URL, rnd, wsOpts } from "./helpers";

/**
 * Runs SQL as a given app user straight in Postgres, the same way PostgREST
 * does (SET ROLE + JWT claims), inside a transaction that is always rolled
 * back. Nothing a probe does survives, so the matrix is safe to run against
 * any local database, seeded or not.
 *
 * FK and user triggers are switched off for the probe (session_replication_role
 * = replica): a write that RLS allows must show up as allowed, not be hidden by
 * a foreign key or a trigger refusing it later.
 */

export const DB_URL = process.env.SUPABASE_DB_URL ?? process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";

export type Persona = {
  name: "anon" | "seeker" | "employer" | "admin";
  role: "anon" | "authenticated";
  uid: string | null;
  /** Text that marks a row as the persona's own: their user id and their organisations. */
  markers: string[];
};

export type Probe = {
  table: string;
  persona: Persona["name"];
  total: number;
  /** Rows the persona can read that are not theirs. */
  foreignVisible: number;
  /** Rows not theirs that a no-op UPDATE reached (or "error"). */
  foreignUpdatable: number | "error";
  /** Rows not theirs that a DELETE reached (or "error"). */
  foreignDeletable: number | "error";
};

export async function connect() {
  const db = new Client({ connectionString: DB_URL });
  await db.connect();
  return db;
}

export async function publicTables(db: Client): Promise<{ name: string; rls: boolean; kind: string }[]> {
  const { rows } = await db.query(
    `select c.relname as name, c.relrowsecurity as rls, c.relkind::text as kind
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind in ('r','p','v','m')
      order by c.relname`,
  );
  return rows;
}

async function firstColumn(db: Client, table: string): Promise<string> {
  const { rows } = await db.query(
    `select column_name from information_schema.columns
      where table_schema = 'public' and table_name = $1
      order by ordinal_position limit 1`,
    [table],
  );
  return rows[0].column_name;
}

const ident = (s: string) => `"${s.replace(/"/g, '""')}"`;

/** Builds `NOT (t::text LIKE ANY(markers))`, or `true` for a persona with no rows of its own. */
function notOwn(p: Persona) {
  if (p.markers.length === 0) return { sql: "true", params: [] as string[] };
  return { sql: `not (t::text like any($1::text[]))`, params: [p.markers.map((m) => `%${m}%`)] as unknown as string[] };
}

async function asPersona<T>(db: Client, p: Persona, fn: () => Promise<T>): Promise<T | "error"> {
  await db.query("begin");
  try {
    await db.query("set local session_replication_role = replica");
    await db.query(`set local role ${p.role}`);
    const claims = JSON.stringify(p.uid ? { sub: p.uid, role: p.role } : { role: p.role });
    await db.query("select set_config('request.jwt.claims', $1, true)", [claims]);
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [p.uid ?? ""]);
    await db.query("select set_config('request.jwt.claim.role', $1, true)", [p.role]);
    return await fn();
  } catch {
    return "error";
  } finally {
    await db.query("rollback");
  }
}

export async function probe(db: Client, table: string, p: Persona): Promise<Probe> {
  const t = ident(table);
  const col = ident(await firstColumn(db, table));
  const own = notOwn(p);
  const { rows: totalRows } = await db.query(`select count(*)::int as n from public.${t}`);

  const count = async (sql: string) => {
    const { rows } = await db.query(sql, own.params);
    return rows[0].n as number;
  };

  const visible = await asPersona(db, p, () => count(`select count(*)::int as n from public.${t} t where ${own.sql}`));
  const updatable = await asPersona(db, p, () =>
    count(`with u as (update public.${t} t set ${col} = t.${col} where ${own.sql} returning 1) select count(*)::int as n from u`),
  );
  const deletable = await asPersona(db, p, () =>
    count(`with d as (delete from public.${t} t where ${own.sql} returning 1) select count(*)::int as n from d`),
  );

  return {
    table,
    persona: p.name,
    total: totalRows[0].n,
    foreignVisible: visible === "error" ? 0 : visible,
    foreignUpdatable: updatable,
    foreignDeletable: deletable,
  };
}

/** Fresh seeker and employer (no data beyond what sign-up creates), the seeded admin, and anon. */
export async function makePersonas(db: Client): Promise<Persona[]> {
  const admin = createClient(URL, SERVICE, wsOpts);
  const make = async (role: "job_seeker" | "employer") => {
    const email = `rls-${role}-${rnd()}@example.com`;
    const { data, error } = await admin.auth.admin.createUser({ email, password: "Sup3rSecret", email_confirm: true, user_metadata: { role } });
    if (error) throw error;
    return data.user!.id;
  };
  const seeker = await make("job_seeker");
  const employer = await make("employer");

  const { rows: adminRows } = await db.query(`select id from public.profiles where role = 'admin' order by created_at limit 1`);
  if (!adminRows[0]) throw new Error("No admin profile in the database: run the seed (supabase db reset).");
  const adminId = adminRows[0].id as string;

  const markersFor = async (uid: string) => {
    const { rows } = await db.query(
      `select organization_id::text as id from public.organization_members where user_id = $1`,
      [uid],
    );
    return [uid, ...rows.map((r) => r.id as string)];
  };

  return [
    { name: "anon", role: "anon", uid: null, markers: [] },
    { name: "seeker", role: "authenticated", uid: seeker, markers: await markersFor(seeker) },
    { name: "employer", role: "authenticated", uid: employer, markers: await markersFor(employer) },
    { name: "admin", role: "authenticated", uid: adminId, markers: await markersFor(adminId) },
  ];
}

export async function cleanupPersonas(personas: Persona[]) {
  const admin = createClient(URL, SERVICE, wsOpts);
  for (const p of personas) {
    if (p.name === "seeker" || p.name === "employer") await admin.auth.admin.deleteUser(p.uid!);
  }
}

/** Policies that let anon write, or let any signed-in user write without an ownership check. */
export async function looseWritePolicies(db: Client) {
  const { rows } = await db.query(
    `select tablename, policyname, cmd, roles::text[] as roles, coalesce(qual, '') as qual, coalesce(with_check, '') as with_check
       from pg_policies
      where schemaname = 'public' and cmd in ('INSERT','UPDATE','DELETE','ALL')
      order by tablename, policyname`,
  );
  return rows as { tablename: string; policyname: string; cmd: string; roles: string[]; qual: string; with_check: string }[];
}

/** Columns that hold personal or secret data, found by name across every public table. */
export const SENSITIVE_COLUMN = /(email|phone|birth|whatsapp|address|token|secret|stripe|cv_url|cv_file|password|ip_)/i;

export async function sensitiveColumns(db: Client) {
  const { rows } = await db.query(
    `select table_name as table, column_name as column from information_schema.columns
      where table_schema = 'public' order by table_name, column_name`,
  );
  return (rows as { table: string; column: string }[]).filter((r) => SENSITIVE_COLUMN.test(r.column));
}

/** How many non-null values of a column, on rows that aren't theirs, the persona can read. */
export async function foreignColumnValues(db: Client, table: string, column: string, p: Persona): Promise<number> {
  const own = notOwn(p);
  const r = await asPersona(db, p, async () => {
    const { rows } = await db.query(
      `select count(t.${ident(column)})::int as n from public.${ident(table)} t where ${own.sql}`,
      own.params,
    );
    return rows[0].n as number;
  });
  return r === "error" ? 0 : r;
}
