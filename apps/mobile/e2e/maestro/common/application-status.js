// Read an application's status from the LOCAL database (service key), so a flow
// can check what was saved rather than what the screen shows.
/* global APPLICATION_ID, EXPECT_STATUS, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var res = http.get(SUPABASE_URL + "/rest/v1/applications?select=status&id=eq." + APPLICATION_ID, {
  headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY }
});
var rows = json(res.body);
if (!rows.length || rows[0].status !== EXPECT_STATUS) throw new Error("status is " + (rows[0] && rows[0].status) + ", expected " + EXPECT_STATUS);
