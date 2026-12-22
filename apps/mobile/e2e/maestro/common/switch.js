// Flip an app setting on the LOCAL stack from inside a flow (Maestro's JS
// runtime has `http`). SUPABASE_URL and SERVICE_KEY come from run.sh.
// SWITCH: "maintenance" (VALUE on|off) or "min-version" (VALUE a version or "reset").
/* global SWITCH, VALUE, SUPABASE_URL, SERVICE_KEY, http */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(SUPABASE_URL)) throw new Error("local stack only");
var row;
if (SWITCH === "maintenance") {
  row = { key: "maintenance", value: { enabled: VALUE === "on", message_en: "", message_ar: "" } };
} else if (SWITCH === "min-version") {
  var v = VALUE === "reset" ? "1.0.0" : VALUE;
  row = { key: "app_versions", value: { min_ios: v, min_android: v, latest_ios: v, latest_android: v } };
} else {
  throw new Error("unknown SWITCH " + SWITCH);
}
var res = http.post(SUPABASE_URL + "/rest/v1/app_settings?on_conflict=key", {
  headers: {
    apikey: SERVICE_KEY,
    Authorization: "Bearer " + SERVICE_KEY,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates"
  },
  body: JSON.stringify(row)
});
if (res.status >= 300) throw new Error("switch failed: " + res.status + " " + res.body);
