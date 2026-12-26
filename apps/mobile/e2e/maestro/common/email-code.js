// Read the newest sign-in code sent to EMAIL from the LOCAL stack's test mailbox
// (Mailpit), and hand it to the flow as output.code. Nothing leaves the machine.
/* global EMAIL, MAILPIT_URL, http, output */
/* eslint-disable no-var -- Maestro's script runtime, not the app bundle */
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(MAILPIT_URL)) throw new Error("local stack only");
var found = http.get(MAILPIT_URL + "/api/v1/search?limit=1&query=" + encodeURIComponent("to:" + EMAIL));
var messages = json(found.body).messages || [];
if (!messages.length) throw new Error("no email for " + EMAIL);
var msg = json(http.get(MAILPIT_URL + "/api/v1/message/" + messages[0].ID).body);
var match = (msg.Text || "").match(/\b(\d{6,10})\b/);
if (!match) throw new Error("no code in the email to " + EMAIL);
output.code = match[1];
