// Check the LOCAL database (service key) has an active job titled EXPECT_TITLE
// posted by EMPLOYER_ID, so the flow checks what was saved, not the screen.
/* global EMPLOYER_ID, EXPECT_TITLE, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var res = http.get(
  SUPABASE_URL + "/rest/v1/jobs?select=status,category,description&employer_id=eq." + EMPLOYER_ID +
    "&title=eq." + encodeURIComponent(EXPECT_TITLE),
  { headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY } }
);
var rows = json(res.body);
if (rows.length !== 1) throw new Error("expected one job titled " + EXPECT_TITLE + ", found " + rows.length);
if (rows[0].status !== "active") throw new Error("job status is " + rows[0].status);
if (!rows[0].category) throw new Error("job has no category");
