import { requireEmployer } from "@/lib/requireEmployer";
import { supabaseServer } from "@/lib/supabaseServer";
import { callRpc } from "@/lib/rpc";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/ui";
import { inviteMember, removeMember, revokeInvite, setMemberRole } from "./actions";

export const dynamic = "force-dynamic";

const ASSIGNABLE = ["admin", "recruiter", "hiring_manager", "viewer"] as const;

type Member = { user_id: string; role: string; created_at: string; profiles: { full_name: string | null; email: string | null } | null };
type Invite = { id: string; email: string; role: string; created_at: string; expires_at: string | null };

const ROLE_BLURB: Record<string, string> = {
  owner: "Full control, including billing and deleting the organization.",
  admin: "Everything except deleting the organization.",
  recruiter: "Post jobs, search candidates, move applicants, run assessments.",
  hiring_manager: "Review applicants and manage interviews.",
  viewer: "Read-only access to applications.",
};

export default async function EmployerRecruitersPage() {
  const ctx = await requireEmployer();
  const canManage = ctx.permissions.has("org.manage_members");
  const supabase = await supabaseServer();

  const [{ data: memberRows }, { data: inviteRows }, emailRows] = await Promise.all([
    supabase
      .from("organization_members")
      .select("user_id, role, created_at, profiles!inner(full_name)")
      .eq("organization_id", ctx.orgId)
      .order("created_at", { ascending: true }),
    // Only org admins can read invites (RLS), so this is empty for everyone else.
    supabase
      .from("organization_invites")
      .select("id, email, role, created_at, expires_at")
      .eq("organization_id", ctx.orgId)
      .is("accepted_at", null)
      .order("created_at", { ascending: false }),
    // Emails only through this RPC (members of your own company).
    callRpc<{ user_id: string; email: string | null }>(supabase, "org_member_emails", { p_org: ctx.orgId }),
  ]);

  const emailOf = new Map(emailRows.map((e) => [e.user_id, e.email]));
  const members = ((memberRows ?? []) as unknown as Member[]).map((m) => ({
    ...m,
    profiles: m.profiles ? { ...m.profiles, email: emailOf.get(m.user_id) ?? null } : null,
  }));
  const invites = (inviteRows ?? []) as unknown as Invite[];

  return (
    <>
      <PageHeader
        eyebrow="Team"
        title="Recruiters"
        description="Who can act on behalf of this organization, and what each role is allowed to do."
      />

      <Panel title="Members" eyebrow={`${members.length} active`}>
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Person</th>
                <th>Role</th>
                <th>Joined</th>
                {canManage ? <th>Manage</th> : null}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => {
                const isOwner = m.role === "owner";
                const isSelf = m.user_id === ctx.user.id;
                return (
                  <tr key={m.user_id}>
                    <td>
                      <div className="font-semibold text-ink">
                        {m.profiles?.full_name ?? "Unnamed"} {isSelf ? <span className="text-xs font-medium text-muted">(you)</span> : null}
                      </div>
                      <div className="text-xs text-muted">{m.profiles?.email ?? "—"}</div>
                    </td>
                    <td>
                      <Pill tone={isOwner ? "ok" : "info"}>{m.role.replace("_", " ")}</Pill>
                      <div className="mt-1 text-xs text-muted">{ROLE_BLURB[m.role]}</div>
                    </td>
                    <td className="text-muted">{new Date(m.created_at).toLocaleDateString()}</td>
                    {canManage ? (
                      <td>
                        {isOwner ? (
                          <span className="text-xs text-muted">Owner cannot be changed here</span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2">
                            <form action={setMemberRole} className="flex items-center gap-2">
                              <input type="hidden" name="user_id" value={m.user_id} />
                              <select name="role" defaultValue={m.role} className="field max-w-40 py-1.5 text-xs">
                                {ASSIGNABLE.map((r) => (
                                  <option key={r} value={r}>
                                    {r.replace("_", " ")}
                                  </option>
                                ))}
                              </select>
                              <button type="submit" className="btn-secondary min-h-9 px-3 py-1.5 text-xs">
                                Save
                              </button>
                            </form>
                            {!isSelf ? (
                              <form action={removeMember}>
                                <input type="hidden" name="user_id" value={m.user_id} />
                                <button type="submit" className="btn-danger">
                                  Remove
                                </button>
                              </form>
                            ) : null}
                          </div>
                        )}
                      </td>
                    ) : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {canManage ? (
        <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.2fr]">
          <Panel title="Invite a recruiter" eyebrow="By email">
            <form action={inviteMember} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="invite-email">
                  Work email
                </label>
                <input id="invite-email" name="email" type="email" required placeholder="colleague@company.com" className="field" />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-muted" htmlFor="invite-role">
                  Role
                </label>
                <select id="invite-role" name="role" defaultValue="recruiter" className="field">
                  {ASSIGNABLE.map((r) => (
                    <option key={r} value={r}>
                      {r.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="btn-primary w-full">
                Send invite
              </button>
            </form>
          </Panel>

          <Panel title="Pending invites" eyebrow={`${invites.length} outstanding`}>
            {invites.length ? (
              <div className="overflow-x-auto">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Role</th>
                      <th>Expires</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {invites.map((i) => (
                      <tr key={i.id}>
                        <td className="font-semibold text-ink">{i.email}</td>
                        <td className="text-muted">{i.role.replace("_", " ")}</td>
                        <td className="text-muted">{i.expires_at ? new Date(i.expires_at).toLocaleDateString() : "—"}</td>
                        <td>
                          <form action={revokeInvite}>
                            <input type="hidden" name="id" value={i.id} />
                            <button type="submit" className="btn-danger">
                              Revoke
                            </button>
                          </form>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No pending invites">Invited colleagues appear here until they accept.</EmptyState>
            )}
          </Panel>
        </div>
      ) : (
        <div className="mt-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-muted">
          Your role ({ctx.memberRole.replace("_", " ")}) can view the team but not change it.
        </div>
      )}
    </>
  );
}
