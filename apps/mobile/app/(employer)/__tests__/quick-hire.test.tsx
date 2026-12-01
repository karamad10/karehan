import type { ReactNode } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import QuickHireScreen from "../quick-hire";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

let mockSettings = { loading: false, enabled: true, paidOnly: false };
jest.mock("../../../src/lib/useAppSettings", () => ({ useQuickHireSettings: () => mockSettings }));
let mockPlan = "free";
jest.mock("../../../src/billing/useSubscription", () => ({ useSubscription: () => ({ plan: mockPlan }) }));
jest.mock("../../../src/billing/purchases", () => ({ inAppPurchases: () => false }));
jest.mock("../../../src/jobs/useEmployerJobs", () => ({
  useEmployerJobs: () => ({
    data: [
      { id: "j1", status: "active", title: "Financial Accountant", experience_level: "mid", salary_min: 12000, salary_max: 16000, salary_currency: "AED" },
      { id: "j2", status: "closed", title: "Old role" },
    ],
  }),
}));
const mockInvite = jest.fn();
const mockOpenProfile = jest.fn();
jest.mock("../../../src/employer/useCandidateActions", () => ({
  useCandidateActions: () => ({
    unlocks: { isUnlocked: () => false, unlockingId: null },
    folders: { folders: [] },
    pending: null,
    cvProblem: null,
    folderCandidate: null,
    closeFolderPicker: jest.fn(),
    isInvited: () => false,
    openProfile: (c: unknown) => mockOpenProfile(c),
    openCv: jest.fn(),
    invite: (c: unknown, jobId: unknown) => mockInvite(c, jobId),
    chooseFolder: jest.fn(),
    addToFolder: jest.fn(),
  }),
}));

jest.mock("../../../src/lib/supabase", () => ({ supabase: {} }));
const mockSearch = jest.fn();
jest.mock("../../../src/match/api", () => {
  const actual = jest.requireActual("../../../src/match/api");
  return { ...actual, quickHireSearch: (a: unknown) => mockSearch(a) };
});

const candidate = {
  id: "c1", name: "Huda Saleh", avatarUrl: null, headline: "Financial Accountant", location: "Abu Dhabi, UAE", years: 4,
  visaStatus: "own_visa", noticePeriod: null, desiredSalary: 14000, desiredSalaryCurrency: "AED", hasCv: false,
};
const response = {
  target: { title: "Financial Accountant", skills: ["IFRS", "SAP", "Reconciliation"] },
  total: 1,
  results: [{
    candidate, score: 81, reason: "3 of 3 skills · salary fits · own visa",
    reasonParts: [{ code: "skills", matched: 3, total: 3 }, { code: "salary_fits" }, { code: "visa", visa: "own_visa" }],
    matchedSkills: ["IFRS", "SAP", "Reconciliation"], missingSkills: [],
  }],
};

function wrap(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockSettings = { loading: false, enabled: true, paidOnly: false };
  mockPlan = "free";
  mockSearch.mockResolvedValue(response);
});

it("says so when Quick Hire is switched off", () => {
  mockSettings = { loading: false, enabled: false, paidOnly: false };
  wrap(<QuickHireScreen />);
  expect(screen.getByText("Quick Hire isn't available yet")).toBeOnTheScreen();
});

it("is open to a Free employer while not limited to paid plans", () => {
  wrap(<QuickHireScreen />);
  expect(screen.getByText("Find candidates")).toBeOnTheScreen();
});

it("is closed to a Free employer when limited to paid plans, with no purchase link on iOS", () => {
  mockSettings = { loading: false, enabled: true, paidOnly: true };
  wrap(<QuickHireScreen />);
  expect(screen.getByText("Quick Hire is on paid plans")).toBeOnTheScreen();
  expect(screen.queryByText("See plans")).toBeNull();
});

it("sends the four answers and shows ranked candidates with a reason", async () => {
  mockPlan = "basic";
  mockSettings = { loading: false, enabled: true, paidOnly: true };
  wrap(<QuickHireScreen />);
  fireEvent.changeText(screen.getByLabelText("Role"), "Financial Accountant");
  fireEvent.press(screen.getByText("Senior"));
  fireEvent.press(screen.getByText("Own visa only"));
  fireEvent.changeText(screen.getByLabelText("From"), "12,000");
  fireEvent.changeText(screen.getByLabelText("To"), "16000");
  fireEvent.press(screen.getByText("Find candidates"));
  await waitFor(() =>
    expect(mockSearch).toHaveBeenCalledWith({
      role: "Financial Accountant", seniority: "senior", visa: "own_visa", salaryMin: 12000, salaryMax: 16000, currency: "AED", jobId: null,
    }),
  );
  expect(await screen.findByText("Huda Saleh")).toBeOnTheScreen();
  expect(screen.getByLabelText("Match score 81 out of 100")).toBeOnTheScreen();
  expect(screen.getByText("3 of 3 skills · salary fits · Own visa")).toBeOnTheScreen();
  expect(screen.getByText("Matching on: IFRS, SAP, Reconciliation")).toBeOnTheScreen();
});

it("fills the answers from one of the employer's live jobs, and invites to it", async () => {
  wrap(<QuickHireScreen />);
  expect(screen.queryByText("Old role")).toBeNull(); // closed jobs are not offered
  fireEvent.press(screen.getByText("Financial Accountant"));
  expect(screen.getByDisplayValue("Financial Accountant")).toBeOnTheScreen();
  expect(screen.getByDisplayValue("12000")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Find candidates"));
  await waitFor(() => expect(mockSearch).toHaveBeenCalledWith(expect.objectContaining({ jobId: "j1", seniority: "mid", salaryMax: 16000 })));
  fireEvent.press(await screen.findByText("Invite to apply"));
  expect(mockInvite).toHaveBeenCalledWith(expect.objectContaining({ id: "c1" }), "j1");
});

it("explains running out of searches", async () => {
  const { MatchError } = jest.requireActual("../../../src/match/api");
  mockSearch.mockRejectedValue(new MatchError("no_credits"));
  wrap(<QuickHireScreen />);
  fireEvent.changeText(screen.getByLabelText("Role"), "Nurse");
  fireEvent.press(screen.getByText("Find candidates"));
  expect(await screen.findByText("CV searches used up")).toBeOnTheScreen();
});

it("reads in Arabic, reason line included", async () => {
  const { inArabic } = jest.requireActual("../../../src/i18n/testing");
  wrap(inArabic(<QuickHireScreen />));
  expect(screen.getByText("من تريد أن توظّف؟")).toBeOnTheScreen();
  fireEvent.changeText(screen.getByLabelText("وظيفة"), "محاسب");
  fireEvent.press(screen.getByText("ابحث عن مرشحين"));
  expect(await screen.findByText("3 من 3 مهارات · الراتب مناسب · تأشيرة خاصة")).toBeOnTheScreen();
});
