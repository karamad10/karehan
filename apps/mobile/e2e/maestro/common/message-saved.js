// Check the LOCAL database (service key) holds a message in THREAD_ID whose
// body contains EXPECT_TEXT, so a flow checks what was saved, not what shows.
/* global THREAD_ID, EXPECT_TEXT, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var res = http.get(
  SUPABASE_URL + "/rest/v1/messages?select=id&thread_id=eq." + THREAD_ID +
    "&body=ilike." + encodeURIComponent("*" + EXPECT_TEXT + "*"),
  { headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY } }
);
if (!json(res.body).length) throw new Error("no saved message containing " + EXPECT_TEXT);
