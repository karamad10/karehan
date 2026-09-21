import {
  COMMAND_ACTIONS, allowedActions, visibleActions, type CommandContext,
} from "../commandCenterActions";

const full: CommandContext = {
  canPostJobs: true,
  isPremium: true,
  canManageMembers: true,
  canManageBilling: true,
};
const bare: CommandContext = {
  canPostJobs: false,
  isPremium: false,
  canManageMembers: false,
  canManageBilling: false,
};

const ids = (list: { id: string }[]) => list.map((a) => a.id);

describe("command centre catalogue", () => {
  it("gives every action a unique id — it is the key a hidden tile is stored by", () => {
    expect(new Set(ids(COMMAND_ACTIONS)).size).toBe(COMMAND_ACTIONS.length);
  });

  it("offers everything to an owner on Premium who can post", () => {
    expect(allowedActions(full)).toHaveLength(COMMAND_ACTIONS.length);
  });

  // A tile that only ever leads to a refusal is worse than no tile.
  it("drops what the plan or the role rules out", () => {
    const allowed = ids(allowedActions(bare));
    for (const gated of ["post-job", "jobs", "response-manager", "members", "billing"]) {
      expect(allowed).not.toContain(gated);
    }
    expect(allowed).toContain("find-candidates");
  });

  it("hides what the user hid", () => {
    const visible = ids(visibleActions(full, new Set(["feed", "my-posts"])));
    expect(visible).not.toContain("feed");
    expect(visible).not.toContain("my-posts");
    expect(visible).toContain("messages");
  });

  // Losing the way back to the plans screen would be unrecoverable from inside
  // the app for anyone who did it by accident.
  it("will not let billing be hidden", () => {
    expect(ids(visibleActions(full, new Set(["billing"])))).toContain("billing");
  });

  it("never resurrects a hidden tile the account may not reach", () => {
    expect(ids(visibleActions(bare, new Set()))).not.toContain("billing");
  });
});
