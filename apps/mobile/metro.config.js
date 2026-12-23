// Expo's own config plus an ID in each bundle, which lets Sentry match a crash
// to the source maps that scripts/ota.sh uploads.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

module.exports = getSentryExpoConfig(__dirname);
