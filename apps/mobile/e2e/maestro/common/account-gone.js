// Check the LOCAL stack (service key) no longer has the account USER_ID: no
// sign-in user and no profile row. Used after "Delete account".
/* global USER_ID, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var headers = { apikey: SERVICE_KEY, Authorization: "Bearer " + SERVICE_KEY };
var authUser = http.get(SUPABASE_URL + "/auth/v1/admin/users/" + USER_ID, { headers: headers });
if (authUser.status !== 404) throw new Error("sign-in user still there (HTTP " + authUser.status + ")");
var profile = http.get(SUPABASE_URL + "/rest/v1/profiles?select=id&id=eq." + USER_ID, { headers: headers });
if (json(profile.body).length) throw new Error("profile row still there");
