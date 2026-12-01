import { render, screen } from "@testing-library/react-native";
import { EmployerDashboard } from "../EmployerDashboard";
import { inArabic } from "../../i18n/testing";

const mockPush = jest.fn();
let mockSummary = { openPositions: 0, newApplications: 0, offersPending: 0, interviewsThisWeek: 0 };

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("../useDashboardSummary", () => ({
  useDashboardSummary: () => ({ summary: mockSummary, isLoading: false, isError: false, refetch: jest.fn() }),
}));
jest.mock("../useVacancySummary", () => ({
  useVacancySummary: () => ({ summary: { active: 0, draft: 0, expiring: 0, closed: 0 } }),
}));
jest.mock("../useAtsFunnel", () => ({
  useAtsFunnel: () => ({ funnel: { applied: 0, screening: 0, interview: 0, offer: 0, hired: 0 }, total: 0 }),
}));
let mockCanPostJobs = true;
let mockPlan = "free";
jest.mock("../../billing/useSubscription", () => ({
  useSubscription: () => ({ plan: mockPlan, canPostJobs: mockCanPostJobs }),
}));
let mockQuickHire = { loading: false, enabled: false, paidOnly: false };
jest.mock("../../lib/useAppSettings", () => ({ useQuickHireSettings: () => mockQuickHire }));
let mockAllows = true;
jest.mock("../useOrganization", () => ({
  useOrganization: () => ({ allows: () => mockAllows }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockCanPostJobs = true;
  mockPlan = "free";
  mockAllows = true;
  mockQuickHire = { loading: false, enabled: false, paidOnly: false };
  mockSummary = { openPositions: 2, newApplications: 5, offersPending: 1, interviewsThisWeek: 3 };
});

it("shows the day's numbers as one strip, not a 2x2 grid of tiles", () => {
  render(<EmployerDashboard />);
  expect(screen.getByLabelText("Open positions: 2")).toBeOnTheScreen();
  expect(screen.getByLabelText("New applications: 5")).toBeOnTheScreen();
  expect(screen.getByLabelText("Offers pending: 1")).toBeOnTheScreen();
  expect(screen.getByLabelText("Weekly interviews: 3")).toBeOnTheScreen();
});

it("says so in one line on a day with nothing on it", () => {
  mockSummary = { openPositions: 0, newApplications: 0, offersPending: 0, interviewsThisWeek: 0 };
  render(<EmployerDashboard />);
  expect(screen.getByText(/nothing new today/i)).toBeOnTheScreen();
  expect(screen.queryByLabelText("Open positions: 0")).not.toBeOnTheScreen();
});

// Branding and credits used to sit at the bottom of a nine-card column, several
// screens below the fold.
it("puts the supporting surfaces on a horizontal rail", () => {
  render(<EmployerDashboard />);
  expect(screen.getByText("Your workspace")).toBeOnTheScreen();
  for (const title of ["Employer branding", "Subscription & credits", "Assessment center"]) {
    expect(screen.getByText(title)).toBeOnTheScreen();
  }
});

// An individual-recruiter plan is search-and-unlock only. A vacancy card whose
// every number is 0 and whose CTA leads to a refusal is worse than no card.
it("drops the vacancy card on a plan that cannot post jobs", () => {
  mockCanPostJobs = false;
  render(<EmployerDashboard />);
  expect(screen.queryByText("Vacancy management")).not.toBeOnTheScreen();
  // Search is what that plan is for, so it stays.
  expect(screen.getByText("Talent search")).toBeOnTheScreen();
});

it("keeps the vacancy card for a company plan", () => {
  render(<EmployerDashboard />);
  expect(screen.getByText("Vacancy management")).toBeOnTheScreen();
});

// The grid lives on its own screen: on a rail every card takes the height of
// the tallest, so putting two dozen tiles in one card stretched its one-line
// neighbours with it.
it("leads the rail with a normal-sized command center card", () => {
  render(<EmployerDashboard />);
  expect(screen.getByText("Command center")).toBeOnTheScreen();
  // The tiles themselves are not here — only the way in.
  expect(screen.queryByText("Find candidates")).not.toBeOnTheScreen();
  expect(screen.queryByText("CV folders")).not.toBeOnTheScreen();
});

// Report RPT-2026-014 §7 named "Talent search" and "Applicant tracking" among
// the English phrases inside the Arabic app.
it("has no English on it in Arabic, apart from the TalentSouq AI brand", () => {
  mockPlan = "premium";
  render(inArabic(<EmployerDashboard />));
  const latin = screen.queryAllByText(/[A-Za-z]{2,}/).map((n) => String(n.props.children));
  expect(latin).toEqual([]);
  expect(screen.getByText("البحث عن المواهب")).toBeOnTheScreen();
  expect(screen.getByText("تتبع المتقدمين")).toBeOnTheScreen();
});

describe("Quick Hire", () => {
  it("is hidden while its admin switch is off", () => {
    render(<EmployerDashboard />);
    expect(screen.queryByText("Quick Hire")).toBeNull();
  });

  it("shows on every plan when switched on and not limited to paid plans", () => {
    mockQuickHire = { loading: false, enabled: true, paidOnly: false };
    render(<EmployerDashboard />);
    expect(screen.getByText("Quick Hire")).toBeOnTheScreen();
  });

  it("stays hidden from a Free employer when limited to paid plans", () => {
    mockQuickHire = { loading: false, enabled: true, paidOnly: true };
    render(<EmployerDashboard />);
    expect(screen.queryByText("Quick Hire")).toBeNull();
  });

  it("shows to a paid employer when limited to paid plans", () => {
    mockQuickHire = { loading: false, enabled: true, paidOnly: true };
    mockPlan = "basic";
    render(<EmployerDashboard />);
    expect(screen.getByText("Quick Hire")).toBeOnTheScreen();
  });
});
