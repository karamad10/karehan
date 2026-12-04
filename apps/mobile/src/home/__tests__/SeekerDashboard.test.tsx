import { render, screen, fireEvent } from "@testing-library/react-native";
import { SeekerDashboard } from "../SeekerDashboard";
import { inArabic } from "../../i18n/testing";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const mockApplications = jest.fn();
const mockInvites = jest.fn();
jest.mock("../../applications/useMyApplications", () => ({ useMyApplications: () => mockApplications() }));
jest.mock("../../invites/useMyInvites", () => ({ useMyInvites: () => mockInvites() }));
let mockCvMatch = false;
jest.mock("../../lib/useAppSettings", () => ({ useCvMatchEnabled: () => mockCvMatch }));
jest.mock("../../profile/useSeekerProfile", () => ({ useSeekerProfile: () => ({ data: { seeker: { cv_url: null } } }) }));

const rows = [
  { status: "submitted" },
  { status: "under_review" },
  { status: "shortlisted" },
  { status: "rejected" },
  { status: "hired" },
];

beforeEach(() => {
  mockPush.mockClear();
  mockCvMatch = false;
  mockApplications.mockReturnValue({ data: rows, isLoading: false });
  mockInvites.mockReturnValue({ pendingCount: 2 });
});

it("counts applications, those still in play, and pending invitations", () => {
  render(<SeekerDashboard />);
  // 5 total; "in progress" excludes the two terminal states (rejected, hired).
  expect(screen.getByLabelText("Applications: 5")).toBeOnTheScreen();
  expect(screen.getByLabelText("In progress: 3")).toBeOnTheScreen();
  expect(screen.getByLabelText("Invitations: 2")).toBeOnTheScreen();
});

it("breaks the total down by status, tallied", () => {
  render(<SeekerDashboard />);
  expect(screen.getByText("Submitted · 1")).toBeOnTheScreen();
  expect(screen.getByText("Under review · 1")).toBeOnTheScreen();
  expect(screen.getByText("Not selected · 1")).toBeOnTheScreen();
  expect(screen.getByText("Hired · 1")).toBeOnTheScreen();
});

it("omits statuses nobody is at, rather than showing a row of zeros", () => {
  render(<SeekerDashboard />);
  expect(screen.queryByText(/^Interview ·/)).toBeNull();
  expect(screen.queryByText(/^Offer ·/)).toBeNull();
});

it("says so plainly when there are no applications", () => {
  mockApplications.mockReturnValue({ data: [], isLoading: false });
  render(<SeekerDashboard />);
  expect(screen.getByText("You haven't applied to anything yet.")).toBeOnTheScreen();
  expect(screen.getByLabelText("Applications: 0")).toBeOnTheScreen();
});

it("routes to the applications list and the job search", () => {
  render(<SeekerDashboard />);

  fireEvent.press(screen.getByLabelText("Applications: 5"));
  expect(mockPush).toHaveBeenCalledWith("/(seeker)/applications");

  fireEvent.press(screen.getByLabelText("Invitations: 2"));
  expect(mockPush).toHaveBeenCalledWith("/(seeker)/invites");

  fireEvent.press(screen.getByText("Browse jobs"));
  expect(mockPush).toHaveBeenCalledWith("/(seeker)/jobs");
});

// Report RPT-2026-014 §7 named this screen: "Submitted", "Not selected",
// "Browse jobs" showed in English in the Arabic app.
it("has no English on it in Arabic", () => {
  render(inArabic(<SeekerDashboard />));
  expect(screen.queryAllByText(/[A-Za-z]{2,}/)).toEqual([]);
  expect(screen.getByText("مُرسل · 1")).toBeOnTheScreen();
  expect(screen.getByText("لم يتم الاختيار · 1")).toBeOnTheScreen();
  expect(screen.getByText("تصفّح الوظائف")).toBeOnTheScreen();
});

describe("Match my CV", () => {
  it("is hidden while its admin switch is off", () => {
    render(<SeekerDashboard />);
    expect(screen.queryByText("Match my CV")).toBeNull();
  });

  it("opens CV Match when switched on", () => {
    mockCvMatch = true;
    render(<SeekerDashboard />);
    fireEvent.press(screen.getAllByText("Match my CV").at(-1)!);
    expect(mockPush).toHaveBeenCalledWith("/(seeker)/cv-match");
  });
});
