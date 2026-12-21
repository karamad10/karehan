// Edge Function contracts: need the E2E stack (scripts/e2e.sh up, then load .e2e/env).
module.exports = { preset: "ts-jest", testEnvironment: "node", testMatch: ["**/functions/*.contract.test.ts"] };
