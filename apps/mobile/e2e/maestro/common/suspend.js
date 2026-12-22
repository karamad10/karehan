// Suspend a test account on the LOCAL stack (Maestro's JS runtime has `http`).
// USER_ID, SUPABASE_URL and SERVICE_KEY come from run.sh / the flow.
/* global USER_ID, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var res = http.request(SUPABASE_URL + "/rest/v1/profiles?id=eq." + USER_ID, {
  method: "PATCH",
  headers: { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY, "Content-Type": "application/json" },
  body: JSON.stringify({ status: "suspended" })
});
if (res.status >= 300) throw new Error("suspend failed: " + res.status + " " + res.body);
