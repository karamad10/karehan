module.exports = {
  preset: "jest-expo",
  // Kept between CI runs (actions/cache), so React Native is transpiled once.
  cacheDirectory: "<rootDir>/.jest-cache",
  // Tests run in parallel now; on a cold cache the first test in a worker can
  // spend seconds transpiling, so allow more than the 5 s default.
  testTimeout: 20_000,
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  transformIgnorePatterns: [
    "/node_modules/(?!(.pnpm|react-native|@react-native(-community)?|expo(nent)?|@expo(nent)?/.*|@react-navigation/.*|@karehan/.*|phosphor-react-native|standard-navigation))",
    "/node_modules/react-native-reanimated/plugin/",
    "/node_modules/@react-native/babel-preset/",
  ],
};
