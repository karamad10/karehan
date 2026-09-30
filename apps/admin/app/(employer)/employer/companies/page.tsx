import { requireEmployer } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { rpcArgs } from "@/lib/writePayload";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { createClientCompany, deleteClientCompany, setClientCompanyStatus, updateOwnCompany } from "./actions";

export const dynamic = "force-dynamic";

type EmployerProfile = {
  profile_id: string;
  company_name: string | null;
  industry: string | null;
  website: string | null;
  hq_location: string | null;
  size: string | null;
  description: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
};

type ClientCompany = {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  contact_name: string | null;
  contact_email: string | null;
  status: string;
  created_at: string;
};

export default async function EmployerCompaniesPage() {
  const ctx = await requireEmployer();
  const canEditOwn = ctx.permissions.has("branding.manage");
  const canManageClients = ctx.permissions.has("org.manage_members");
  const supabase = await supabaseServer();

  // Contact details are private to the company: they come through the
  // members-only RPC, not a direct select (which is refused for every
  // signed-in user — migration 20260930181117_employer_private_columns).
  const [{ data: publicRow }, { data: privateRow }, { data: clientRows }, { data: jobCounts }] = await Promise.all([
    ctx.employerProfileId
      ? supabase
          .from("employer_profiles")
          .select("profile_id, company_name, industry, website, hq_location, size, description")
          .eq("profile_id", ctx.employerProfileId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
    ctx.employerProfileId
      ? supabase.rpc("employer_private_profile", rpcArgs("employer_private_profile", { p_org: ctx.employerProfileId }))
      : Promise.resolve({ data: null }),
    supabase
      .from("client_companies")
      .select("id, name, industry, website, contact_name, contact_email, status, created_at")
      .eq("organization_id", ctx.orgId)
      .order("status", { ascending: true })
      .order("name", { ascending: true }),
    ctx.employerProfileId
      ? supabase.from("jobs").select("client_company_id").eq("employer_id", ctx.employerProfileId).not("client_company_id", "is", null)
      : Promise.resolve({ data: [] }),
  ]);

  const privateCols = (privateRow ?? {}) as Partial<Pick<EmployerProfile, "contact_name" | "contact_email" | "contact_phone">>;
  const profile = publicRow
    ? ({
        ...(publicRow as Omit<EmployerProfile, "contact_name" | "contact_email" | "contact_phone">),
        contact_name: privateCols.contact_name ?? null,
        contact_email: privateCols.contact_email ?? null,
        contact_phone: privateCols.contact_phone ?? null,
      } as EmployerProfile)
    : null;
  const clients = (clientRows ?? []) as ClientCompany[];
  const jobsPerClient = new Map<string, number>();
  for (const row of (jobCounts ?? []) as { client_company_id: string | null }[]) {
    if (row.client_company_id) jobsPerClient.set(row.client_company_id, (jobsPerClient.get(row.client_company_id) ?? 0) + 1);
  }

  return (
    <>
      <PageHeader
        eyebrow="Companies"
        title="Your company and clients"
        description="The company you hire as, plus any client companies you recruit on behalf of."
      />

      <Panel title="Your company" eyebrow="Public profile">
        {!profile ? (
          <EmptyState title="No company profile yet">
            This organization has no employer profile. It is created when the owner completes employer onboarding in the app.
          </EmptyState>
        ) : (
          <form action={updateOwnCompany} className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="company_name">
                Company name
              </label>
              <input id="company_name" name="company_name" required defaultValue={profile.company_name ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="industry">
                Industry
              </label>
              <input id="industry" name="industry" defaultValue={profile.industry ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="size">
                Company size
              </label>
              <input id="size" name="size" defaultValue={profile.size ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="website">
                Website
              </label>
              <input id="website" name="website" defaultValue={profile.website ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="hq_location">
                Headquarters
              </label>
              <input id="hq_location" name="hq_location" defaultValue={profile.hq_location ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="description">
                About
              </label>
              <textarea id="description" name="description" rows={4} defaultValue={profile.description ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="contact_name">
                Contact name
              </label>
              <input id="contact_name" name="contact_name" defaultValue={profile.contact_name ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="contact_email">
                Contact email
              </label>
              <input id="contact_email" name="contact_email" type="email" defaultValue={profile.contact_email ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="contact_phone">
                Contact phone
              </label>
              <input id="contact_phone" name="contact_phone" defaultValue={profile.contact_phone ?? ""} className="field" disabled={!canEditOwn} />
            </div>
            {canEditOwn ? (
              <div className="flex items-end sm:col-span-2">
                <button type="submit" className="btn-primary">
                  Save company
                </button>
              </div>
            ) : (
              <p className="text-sm text-muted sm:col-span-2">Your role ({ctx.memberRole.replace("_", " ")}) can view but not edit the company profile.</p>
            )}
          </form>
        )}
      </Panel>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Panel title="Client companies" eyebrow={`${clients.length} total`}>
          {clients.length ? (
            <div className="overflow-x-auto">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Client</th>
                    <th>Contact</th>
                    <th>Jobs</th>
                    <th>Status</th>
                    {canManageClients ? <th /> : null}
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <div className="font-semibold text-ink">{c.name}</div>
                        <div className="text-xs text-muted">{c.industry ?? c.website ?? "—"}</div>
                      </td>
                      <td className="text-muted">
                        <div>{c.contact_name ?? "—"}</div>
                        <div className="text-xs">{c.contact_email ?? ""}</div>
                      </td>
                      <td className="text-muted">{jobsPerClient.get(c.id) ?? 0}</td>
                      <td>
                        <Pill tone={c.status === "active" ? "ok" : "mut"}>{c.status}</Pill>
                      </td>
                      {canManageClients ? (
                        <td>
                          <div className="flex flex-wrap gap-2">
                            <form action={setClientCompanyStatus}>
                              <input type="hidden" name="id" value={c.id} />
                              <input type="hidden" name="status" value={c.status === "active" ? "archived" : "active"} />
                              <button type="submit" className="btn-secondary min-h-9 px-3 py-1.5 text-xs">
                                {c.status === "active" ? "Archive" : "Restore"}
                              </button>
                            </form>
                            <form action={deleteClientCompany}>
                              <input type="hidden" name="id" value={c.id} />
                              <button type="submit" className="btn-danger">
                                Delete
                              </button>
                            </form>
                          </div>
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState title="No client companies yet">
              Add the companies you recruit for to keep their roles and applicants organized.
            </EmptyState>
          )}
        </Panel>

        {canManageClients ? (
          <Panel title="Add a client company" eyebrow="Internal record">
            <form action={createClientCompany} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-name">
                  Client name
                </label>
                <input id="client-name" name="name" required placeholder="Acme Logistics" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-industry">
                  Industry
                </label>
                <input id="client-industry" name="industry" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-website">
                  Website
                </label>
                <input id="client-website" name="website" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-contact-name">
                  Contact name
                </label>
                <input id="client-contact-name" name="contact_name" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-contact-email">
                  Contact email
                </label>
                <input id="client-contact-email" name="contact_email" type="email" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="client-notes">
                  Notes
                </label>
                <textarea id="client-notes" name="notes" rows={3} className="field" />
              </div>
              <button type="submit" className="btn-primary w-full">
                Add client
              </button>
            </form>
          </Panel>
        ) : null}
      </div>
    </>
  );
}
