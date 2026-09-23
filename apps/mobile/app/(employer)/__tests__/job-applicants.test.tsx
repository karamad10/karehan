import { render, screen, fireEvent } from "@testing-library/react-native";
import JobApplicants from "../job-applicants";

const applicants = [
  { id: "a1", name: "Michael Fischer", headline: "Procurement Officer", status: "hired", created_at: "2026-08-01T00:00:00Z", avatar_url: null },
  { id: "a2", name: "Elise Moreau", headline: "Operations Director", status: "interview", created_at: "2026-07-31T00:00:00Z", avatar_url: null },
  { id: "a3", name: "Ananya Kurian", headline: "Documentation Clerk", status: "under_review", created_at: "2026-07-17T00:00:00Z", avatar_url: null },
];

const mockPush = jest.fn();
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush }),
  useLocalSearchParams: () => ({ jobId: "job-1", title: "Fleet Supervisor" }),
}));
jest.mock("../../../src/applications/useJobApplicants", () => ({
  useJobApplicants: () => ({
    data: applicants,
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));

beforeEach(() => mockPush.mockClear());

describe("the applicant list", () => {
  // The card used to be a <SectionCard label="Applicant" icon="person">, so the
  // word "Applicant" and a person glyph appeared once per row above the actual
  // person's avatar and name. Three facts, one of them real.
  it("does not label every candidate 'Applicant' above their own name", () => {
    render(<JobApplicants />);
    expect(screen.getByText("Michael Fischer")).toBeOnTheScreen();
    expect(screen.queryByText("Applicant")).toBeNull();
  });

  it("shows each candidate's name, headline and status", () => {
    render(<JobApplicants />);
    expect(screen.getByText("Elise Moreau")).toBeOnTheScreen();
    expect(screen.getByText("Operations Director")).toBeOnTheScreen();
    expect(screen.getByText("Interview")).toBeOnTheScreen();
  });

  it("opens the candidate when the tile is tapped anywhere, not just the name", () => {
    render(<JobApplicants />);
    fireEvent.press(screen.getByText("Ananya Kurian"));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: "/(employer)/applicant",
      params: { applicationId: "a3" },
    });
  });

  it("filters by status, and the chip carries the count", () => {
    render(<JobApplicants />);
    expect(screen.getByText("All (3)")).toBeOnTheScreen();
    fireEvent.press(screen.getByText("Interview (1)"));
    expect(screen.getByText("Elise Moreau")).toBeOnTheScreen();
    expect(screen.queryByText("Michael Fischer")).toBeNull();
  });

  it("keeps the sort toggle reachable as a labelled control", () => {
    render(<JobApplicants />);
    const toggle = screen.getByLabelText("Sort by oldest");
    expect(screen.getByText("Newest")).toBeOnTheScreen();
    fireEvent.press(toggle);
    expect(screen.getByText("Oldest")).toBeOnTheScreen();
  });
});
