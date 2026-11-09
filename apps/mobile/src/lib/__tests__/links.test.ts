import { ACCOUNT_MANAGER_EMAIL, CONTACT, LINKS, accountManagerMailto } from "../links";

// Report RPT-2026-014 §6: privacy@talentsouq.com was undeliverable, and that
// domain belongs to someone else. Every published address is on the owned one.
it("publishes only addresses on the owned domain", () => {
  for (const email of Object.values(CONTACT)) expect(email).toMatch(/^[a-z]+@talentsouq\.it\.com$/);
  expect(ACCOUNT_MANAGER_EMAIL).toBe(CONTACT.accounts);
  expect(LINKS.contact).toBe(`mailto:${CONTACT.support}`);
  expect(accountManagerMailto("org-1")).toMatch(/^mailto:accounts@talentsouq\.it\.com\?/);
});

it("links to legal pages on the owned domain", () => {
  expect(LINKS.privacy).toBe("https://talentsouq.it.com/privacy");
  expect(LINKS.terms).toBe("https://talentsouq.it.com/terms");
});
