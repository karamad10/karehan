const { withAppBuildGradle } = require("@expo/config-plugins");

module.exports = function withAndroidReleaseSigningFix(config) {
  return withAppBuildGradle(config, (config) => {
    let contents = config.modResults.contents.replace(
      /(\n\s*release\s*\{[\s\S]*?)\n\s*signingConfig\s+signingConfigs\.debug/g,
      "$1\n            // EAS Build injects release signing credentials.",
    );

    if (!contents.includes("eas-build.gradle")) {
      contents += `

// Import EAS Build signing config when building on EAS.
if (file("./eas-build.gradle").exists()) {
    apply from: "./eas-build.gradle"
}
`;
    }

    config.modResults.contents = contents;
    return config;
  });
};
