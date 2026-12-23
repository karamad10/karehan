import { render, screen } from "@testing-library/react-native";
import Billing from "../billing";

// Purchases are switched off on iOS (src/billing/purchases.ts); these tests
// cover the selling screen, so they run as Android unless a test says otherwise.
jest.mock("../../../src/billing/purchases", () => ({ inAppPurchases: jest.fn(() => true) }));
import { inAppPurchases } from "../../../src/billing/purchases";

let mockRole: "owner" | "recruiter" = "owner";
let mockAccountKind: "company" | "individual" = "company";
let mockSubscription: Record<string, unknown>;

const companyStarter = {
  isLoading: false,
  plan: "starter" as string,
  isPaid: true,
  isTrialing: false,
  termStart: "2026-01-01T00:00:00Z",
  termEnd: "2027-01-01T00:00:00Z",
  currentPeriodEnd: "2027-01-01T00:00:00Z",
  billingMode: "upfront" as const,
  cancelAtPeriodEnd: false,
  upgradesTo: ["professional", "business"],
  downgradesTo: [],
  invalidate: jest.fn(),
};

const soloGrowth = {
  isLoading: false,
  plan: "solo_growth" as const,
  isPaid: true,
  isTrialing: false,
  termStart: null,
  termEnd: null,
  currentPeriodEnd: "2026-10-14T00:00:00Z",
  billingMode: null,
  cancelAtPeriodEnd: false,
  upgradesTo: ["solo_pro"],
  downgradesTo: ["solo_starter"],
  invalidate: jest.fn(),
};

jest.mock("../../../src/billing/useSubscription", () => ({ useSubscription: () => mockSubscription }));
jest.mock("../../../src/profile/useEmployerProfile", () => ({
  useEmployerProfile: () => ({ data: { account_kind: mockAccountKind } }),
}));
jest.mock("../../../src/employer/useOrganization", () => ({
  useOrganization: () => ({
    organizationId: "org-1",
    role: mockRole,
    // Mirrors the real helper: only owner/admin hold org.manage_billing.
    allows: (permission: string) =>
      permission === "org.manage_billing" ? mockRole === "owner" : true,
  }),
}));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({}) }));
jest.mock("expo-web-browser", () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock("../../../src/lib/supabase", () => ({ supabase: { functions: { invoke: jest.fn() } } }));

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = "owner";
  mockAccountKind = "company";
  mockSubscription = { ...companyStarter };
});

it("offers the upgrade and cancellation paths to an owner", () => {
  render(<Billing />);
  expect(screen.getByText("Move to Professional")).toBeOnTheScreen();
  expect(screen.getByText("Payment method & invoices")).toBeOnTheScreen();
  expect(screen.getByText("End subscription")).toBeOnTheScreen();
});

/**
 * The edge functions refuse anyone without `org.manage_billing`, so a recruiter
 * pressing these buttons could only ever collect a 403. Worse, before the
 * server resolved the organization, a colleague's purchase would have been
 * keyed to their own profile id rather than the company's.
 */
it("shows a recruiter the plan but none of the money buttons", () => {
  mockRole = "recruiter";
  render(<Billing />);
  expect(screen.getByText(/billing is managed by an owner or admin/i)).toBeOnTheScreen();
  expect(screen.queryByText("Move to Professional")).not.toBeOnTheScreen();
  expect(screen.queryByText("Payment method & invoices")).not.toBeOnTheScreen();
  expect(screen.queryByText("End subscription")).not.toBeOnTheScreen();
  // The tiers themselves stay visible — knowing what the company pays for is
  // not a privileged act.
  expect(screen.getByText("Business")).toBeOnTheScreen();
});

// Bundle spec section 3: the dashboard must show the term's start and end, not
// just the next renewal — with monthly installments those are different dates.
it("shows the 12-month term, not just the next renewal", () => {
  render(<Billing />);
  expect(screen.getByText(/2026/)).toBeOnTheScreen();
  expect(screen.getByText(/paid upfront for 12 months/i)).toBeOnTheScreen();
});

// The two families are different products, not tiers of one.
it("shows an individual recruiter only the solo tiers", () => {
  mockAccountKind = "individual";
  mockSubscription = { ...soloGrowth };
  render(<Billing />);

  // "Growth" appears twice — as the tier heading and as the current-plan
  // badge — so assert on at least one of each name rather than exactly one.
  for (const tier of ["Starter", "Growth", "Pro"]) {
    expect(screen.getAllByText(tier).length).toBeGreaterThan(0);
  }
  expect(screen.queryByText("Professional")).not.toBeOnTheScreen();
  expect(screen.queryByText("Business")).not.toBeOnTheScreen();
  // No 12-month term, and no upfront/monthly choice — solo billing is monthly.
  expect(screen.queryByText("Yearly")).not.toBeOnTheScreen();
  expect(screen.getByText(/renews/i)).toBeOnTheScreen();
});

// The freelance spec asks for "upgrade/downgrade with proration"; the company
// bundles deliberately offer no mid-term downgrade at all.
it("lets a solo subscriber move down as well as up", () => {
  mockAccountKind = "individual";
  mockSubscription = { ...soloGrowth };
  render(<Billing />);
  expect(screen.getByText("Move to Pro")).toBeOnTheScreen();
  expect(screen.getByText("Move to Starter")).toBeOnTheScreen();
});

it("tells a solo account what its plan does not include", () => {
  mockAccountKind = "individual";
  mockSubscription = { ...soloGrowth };
  render(<Billing />);
  expect(screen.getByText(/posting jobs and team seats need a company account/i)).toBeOnTheScreen();
});

it("on iOS shows the plan but nothing to buy", () => {
  (inAppPurchases as jest.Mock).mockReturnValueOnce(false).mockReturnValue(false);
  render(<Billing />);
  expect(screen.getByText("Plan changes aren't available in the app")).toBeOnTheScreen();
  expect(screen.queryByText(/^Start /)).toBeNull();
  (inAppPurchases as jest.Mock).mockReturnValue(true);
});

it("shows a monthly package its renewal date and no 12-month term", () => {
  mockSubscription = { ...companyStarter, billingMode: null, termStart: null, termEnd: null, currentPeriodEnd: "2026-10-14T00:00:00Z" };
  render(<Billing />);
  expect(screen.getByText(/renews/i)).toBeOnTheScreen();
  expect(screen.queryByText(/12-month term/i)).toBeNull();
});

it("quotes the three packages with their price", () => {
  mockSubscription = { ...companyStarter, plan: "free", isPaid: false, billingMode: null };
  render(<Billing />);
  for (const price of ["AED 1,490", "AED 4,990", "AED 12,990"]) expect(screen.getByText(price)).toBeOnTheScreen();
  expect(screen.queryByText("Premium")).toBeNull();
});

it("still shows a retired plan to an account that is on it", () => {
  mockSubscription = { ...companyStarter, plan: "premium", upgradesTo: [] };
  render(<Billing />);
  expect(screen.getAllByText("Premium").length).toBeGreaterThan(0);
  expect(screen.queryByText(/^Move to /)).toBeNull();
});
