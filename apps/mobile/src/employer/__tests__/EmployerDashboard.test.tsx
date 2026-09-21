import { render, screen } from "@testing-library/react-native";
import { EmployerDashboard } from "../EmployerDashboard";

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
let mockAllows = true;
jest.mock("../useOrganization", () => ({
  useOrganization: () => ({ allows: () => mockAllows }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockCanPostJobs = true;
  mockPlan = "free";
  mockAllows = true;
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

// The rail leads with every action in the app, because the section card that
// owns a given screen can be three screens down.
it("leads the rail with the command center", () => {
  render(<EmployerDashboard />);
  expect(screen.getByText("Command center")).toBeOnTheScreen();
  for (const action of ["Find candidates", "Interviews", "Subscription", "Credits", "CV folders"]) {
    expect(screen.getByText(action)).toBeOnTheScreen();
  }
  // Also the AI, which has its own section card further up — hence two of it.
  expect(screen.getAllByText("TalentSouq AI").length).toBe(2);
});

it("hides command-center actions the account cannot reach", () => {
  mockCanPostJobs = false;
  mockAllows = false;
  render(<EmployerDashboard />);
  expect(screen.queryByText("Post a job")).not.toBeOnTheScreen();
  expect(screen.queryByText("Team & seats")).not.toBeOnTheScreen();
  // Not a Premium account, so the response manager is not advertised.
  expect(screen.queryByText("Response manager")).not.toBeOnTheScreen();
  expect(screen.getByText("Find candidates")).toBeOnTheScreen();
});

it("offers the response manager on Premium", () => {
  mockPlan = "premium";
  render(<EmployerDashboard />);
  expect(screen.getByText("Response manager")).toBeOnTheScreen();
});
