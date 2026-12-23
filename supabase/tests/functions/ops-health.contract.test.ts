import { call, describeStack, service, ANON_KEY, SERVICE_KEY } from "./contract";

jest.setTimeout(60_000);

const SECRET = process.env.E2E_MONITOR_SECRET ?? "";

/** Health summary for the external monitor. Only the monitor secret opens it. */
describeStack("ops-health", () => {
  test("no secret, a wrong secret, or a Supabase key is refused", async () => {
    expect((await call("ops-health", {})).status).toBe(401);
    expect((await call("ops-health", { headers: { "x-monitor-secret": "wrong" } })).status).toBe(401);
    expect((await call("ops-health", { headers: { Authorization: `Bearer ${ANON_KEY}` } })).status).toBe(401);
    expect((await call("ops-health", { headers: { Authorization: `Bearer ${SERVICE_KEY}` } })).status).toBe(401);
  });

  test("the right secret gets a summary of counts", async () => {
    const res = await call("ops-health", { headers: { "x-monitor-secret": SECRET } });
    expect(res.status).toBe(200);
    expect(res.body.health).toMatchObject({ db: true });
    // The local stack has no metrics page, so the reading is empty but present.
    expect(res.body.health).toHaveProperty("database");
    expect(Array.isArray(res.body.problems)).toBe(true);
    expect(typeof res.body.ok).toBe("boolean");
  });

  test("a recent edge function error shows up as a problem", async () => {
    const { data } = await service.from("ops_events")
      .insert({ source: "contract-test", message: "boom" }).select("id").single();
    const res = await call("ops-health", { headers: { "x-monitor-secret": SECRET } });
    await service.from("ops_events").delete().eq("id", data!.id);
    expect(res.body.ok).toBe(false);
    expect(res.body.problems.join(" ")).toContain("contract-test (1)");
  });
});
