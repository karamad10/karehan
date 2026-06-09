// Wraps the default Expo Metro config with Sentry's serializer so JS source
// maps are generated for readable production stack traces.
const { getSentryExpoConfig } = require("@sentry/react-native/metro");

const config = getSentryExpoConfig(__dirname);

module.exports = config;
