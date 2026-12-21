import { expect, test as base } from "@playwright/test";

/**
 * Every admin E2E test imports `test` from here instead of @playwright/test.
 *
 * It fails the test when the page throws an uncaught exception or logs a
 * console error, so a broken page can't pass just because the element we
 * asserted on still rendered. Expected noise (for example the 400 the auth
 * endpoint returns for a deliberately wrong password) goes in ALLOWED.
 */
const ALLOWED: RegExp[] = [
  // Supabase auth answers a wrong password with 400; the browser logs the failed request.
  /Failed to load resource: the server responded with a status of 400/,
];

export const test = base.extend<{ pageErrorGuard: void }>({
  pageErrorGuard: [
    async ({ page }, use, testInfo) => {
      const problems: string[] = [];
      // Buttons for hard-to-undo actions ask "Are you sure?" first; tests always say yes.
      page.on("dialog", (dialog) => void dialog.accept());
      page.on("pageerror", (error) => problems.push(`pageerror on ${page.url()}: ${error.message}`));
      page.on("console", (message) => {
        if (message.type() !== "error") return;
        const text = message.text();
        if (ALLOWED.some((pattern) => pattern.test(text))) return;
        problems.push(`console.error on ${page.url()}: ${text}`);
      });
      await use();
      if (problems.length > 0 && testInfo.status === testInfo.expectedStatus) {
        expect(problems, "the page logged errors while this test ran").toEqual([]);
      }
    },
    { auto: true },
  ],
});

export { expect };
export type { Page, TestInfo } from "@playwright/test";
