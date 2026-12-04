import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import MyJobs from "../jobs";

const mockPush = jest.fn();
const mockSetStatus = jest.fn(() => Promise.resolve());
const mockDuplicate = jest.fn(() => Promise.resolve());

const jobs = [
  { id: "j1", title: "Fleet Supervisor", status: "active", employment_type: "full_time", location_mode: "on_site", application_deadline: "2027-01-30", applicant_count: 5, is_featured: false },
  { id: "j2", title: "Inventory Clerk", status: "draft", employment_type: "contract", location_mode: "on_site", application_deadline: "2027-02-25", applicant_count: 0, is_featured: false },
  { id: "j3", title: "Lead Mobile Developer", status: "closed", employment_type: "freelance", location_mode: "on_site", application_deadline: "2027-03-30", applicant_count: 2, is_featured: true },
];

jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("../../../src/employer/useVacancySummary", () => ({
  EXPIRING_WINDOW_DAYS: 7,
  useVacancySummary: () => ({
    data: jobs,
    summary: { active: 1, draft: 1, expiring: 0, closed: 1 },
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
    setStatus: mockSetStatus,
    duplicateJob: mockDuplicate,
  }),
}));
jest.mock("../../../src/ui/HeaderActions", () => ({ HeaderActions: () => null }));

beforeEach(() => {
  mockPush.mockClear();
  mockSetStatus.mockClear();
  mockDuplicate.mockClear();
});

describe("My jobs", () => {
  it("shows the applicant count on the card, so the list is scannable", () => {
    render(<MyJobs />);
    expect(screen.getByText("5 applicants")).toBeOnTheScreen();
    expect(screen.getByText("0 applicants")).toBeOnTheScreen();
  });

  // With 125 listings, the three drafts were only reachable by scrolling.
  it("filters the list by lifecycle group", () => {
    render(<MyJobs />);
    expect(screen.getByText("Fleet Supervisor")).toBeOnTheScreen();
    fireEvent.press(screen.getByText("Drafts (1)"));
    expect(screen.getByText("Inventory Clerk")).toBeOnTheScreen();
    expect(screen.queryByText("Fleet Supervisor")).toBeNull();
  });

  it("says what state a listing is in rather than echoing the raw status", () => {
    render(<MyJobs />);
    expect(screen.getByText("Live")).toBeOnTheScreen();
    expect(screen.getByText("Draft")).toBeOnTheScreen();
    expect(screen.getByText("Featured")).toBeOnTheScreen();
  });

  it("opens the applicants for that job from the card's main button", () => {
    render(<MyJobs />);
    fireEvent.press(screen.getByText("5 applicants"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(employer)/job-applicants",
      params: { jobId: "j1", title: "Fleet Supervisor" },
    });
  });

  it("gives Edit its own labelled control instead of a bare text link", () => {
    render(<MyJobs />);
    fireEvent.press(screen.getAllByLabelText("Edit")[0]);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(employer)/post-job",
      params: { id: "j1" },
    });
  });

  // Pause / Duplicate / Close used to be 13pt text links wrapped across two
  // rows inside the card, with "Close" a few pixels from "Duplicate".
  describe("the lifecycle actions", () => {
    it("are behind one button rather than crowding the card", () => {
      render(<MyJobs />);
      expect(screen.queryByText("Duplicate")).toBeNull();
      fireEvent.press(screen.getAllByLabelText("More")[0]);
      expect(screen.getByText("Duplicate")).toBeOnTheScreen();
      expect(screen.getByText("Pause")).toBeOnTheScreen();
      expect(screen.getByText("Close listing")).toBeOnTheScreen();
    });

    it("offer Publish, not Pause, for a draft", () => {
      render(<MyJobs />);
      fireEvent.press(screen.getAllByLabelText("More")[1]);
      expect(screen.getByText("Publish")).toBeOnTheScreen();
      expect(screen.queryByText("Pause")).toBeNull();
    });

    it("offer nothing but Duplicate once a listing is closed", () => {
      render(<MyJobs />);
      fireEvent.press(screen.getAllByLabelText("More")[2]);
      expect(screen.getByText("Duplicate")).toBeOnTheScreen();
      expect(screen.queryByText("Close listing")).toBeNull();
      expect(screen.queryByText("Publish")).toBeNull();
    });

    it("run the action they name, once the sheet has closed", async () => {
      render(<MyJobs />);
      fireEvent.press(screen.getAllByLabelText("More")[0]);
      fireEvent.press(screen.getByText("Pause"));
      await waitFor(() => expect(mockSetStatus).toHaveBeenCalledWith("j1", "paused"));
    });
  });
});
