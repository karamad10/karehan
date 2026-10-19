import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { MatchesScreen } from "../MatchesScreen";
import type { MatchItem } from "../useMatchDigest";

/**
 * The TalentAI tab assembles six blocks from five hooks. These check that the
 * assembly holds together and, more importantly, that each block says the right
 * thing in the states a real user hits: configured with results, configured
 * with none, and not set up at all.
 */

const items: MatchItem[] = [
  { id: "j1", title: "Lead Operations Manager", sub: "Pearl Logistics", score: 0.91, reason: "Matches your logistics background and Dubai preference.", imageUri: null },
  { id: "j2", title: "Warehouse Supervisor", sub: "Falcon", score: 0.62, reason: "Overlapping skills.", imageUri: null },
  { id: "j3", title: "Junior Coordinator", sub: "Oasis", score: 0.31, reason: "Partial fit.", imageUri: null },
];

let mockDigest: any = { summary: "Three roles stood out this week.", createdAt: new Date().toISOString(), items };
let mockIntent: any = {
  data: { parsed: { summary: "Senior operations roles in Dubai", skills: [] }, enabled: true, lastManualMatchAt: null },
  isLoading: false,
  setEnabled: { mutate: jest.fn(), isPending: false },
};
let mockMarket: any = {
  data: {
    market: {
      demandSample: 200,
      supplySample: 1,
      rows: [],
      top: [
        { skill: "Logistics", demandCount: 80, demandShare: 0.4, supplyCount: 1, covered: true, ratio: null },
        { skill: "SAP", demandCount: 60, demandShare: 0.3, supplyCount: 0, covered: false, ratio: null },
      ],
      gaps: [{ skill: "SAP", demandCount: 60, demandShare: 0.3, supplyCount: 0, covered: false, ratio: null }],
      coveredTop: 1,
      coverage: 0.57,
    },
    scarce: [],
  },
  isLoading: false,
  isError: false,
  refetch: jest.fn(),
};

jest.mock("../useMatchDigest", () => ({
  useMatchDigest: () => ({
    data: mockDigest,
    isLoading: false,
    isError: false,
    isRefetching: false,
    refetch: jest.fn(),
  }),
}));
jest.mock("../useSkillMarket", () => ({ useSkillMarket: () => mockMarket }));
jest.mock("../../profile/useMatchIntent", () => ({ useMatchIntent: () => mockIntent }));
jest.mock("../../profile/useRunMatch", () => ({
  useRunMatch: () => ({ mutate: jest.fn(), isPending: false, data: undefined }),
}));
jest.mock("../../profile/useSeekerProfile", () => ({
  useSeekerProfile: () => ({ completeness: 85, data: null }),
}));
jest.mock("../../applications/useMyApplications", () => ({
  useMyApplications: () => ({ data: [{ status: "submitted" }, { status: "interview" }] }),
}));
jest.mock("../../profile/ProfileHelpers", () => ({ ProfileHelpers: () => null }));
// The employer half of SignalRow reaches supabase (and so AsyncStorage) at
// import time, which has no native module under jest.
jest.mock("../../employer/useAtsFunnel", () => ({
  useAtsFunnel: () => ({ funnel: { applied: 0, screening: 0, interview: 0, offer: 0, hired: 0 }, total: 0 }),
}));
jest.mock("../../ui/HeaderActions", () => ({ HeaderActions: () => null }));
// Shortlisting a match writes to cv_folders, so this reaches supabase (and so
// AsyncStorage) at import time too.
let mockFolders: any = { folders: [], addCandidate: jest.fn(), createFolder: jest.fn() };
jest.mock("../../employer/useTalentSearch", () => ({ useCvFolders: () => mockFolders }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

beforeEach(() => {
  mockDigest = { summary: "Three roles stood out this week.", createdAt: new Date().toISOString(), items };
  mockIntent = {
    data: { parsed: { summary: "Senior operations roles in Dubai", skills: [] }, enabled: true, lastManualMatchAt: null },
    isLoading: false,
    setEnabled: { mutate: jest.fn(), isPending: false },
  };
});

it("leads with what the companion found, not with its own configuration state", () => {
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("3 roles worth a look")).toBeTruthy();
  expect(screen.getByText("Best fit 91%")).toBeTruthy();
  // The brief is shown, not hidden behind Edit — a matcher you cannot inspect
  // is one you cannot correct.
  expect(screen.getByText("Senior operations roles in Dubai")).toBeTruthy();
});

it("ranks the matches and gives the best one its reasoning", () => {
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("Lead Operations Manager")).toBeTruthy();
  expect(screen.getByText("Matches your logistics background and Dubai preference.")).toBeTruthy();
  expect(screen.getByText("91%")).toBeTruthy();
  expect(screen.getByText("62%")).toBeTruthy();
});

it("counts only matches above a coin-flip as strong", () => {
  render(<MatchesScreen audience="seeker" />);
  // 0.91 and 0.62 qualify; 0.31 does not.
  expect(screen.getByLabelText("Strong matches: 2")).toBeTruthy();
});

it("names the skill gap and what it would take to close it", () => {
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("57%")).toBeTruthy();
  expect(screen.getByText("1 in-demand skill is missing from your profile")).toBeTruthy();
  expect(screen.getByText("SAP  30%")).toBeTruthy();
  expect(screen.getByLabelText("Update my skills")).toBeTruthy();
});

it("states the sample it read, so a share is never mistaken for a census", () => {
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("Most asked for, across 200 live roles")).toBeTruthy();
});

it("offers setup, and nothing else, before the companion is configured", () => {
  mockIntent = { data: null, isLoading: false, setEnabled: { mutate: jest.fn(), isPending: false } };
  mockDigest = { summary: null, createdAt: null, items: [] };
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("Let's tune your search")).toBeTruthy();
  expect(screen.getByLabelText("Set up your companion")).toBeTruthy();
  expect(screen.queryByLabelText("Find roles now")).toBeNull();
});

it("says it is standing by rather than claiming matches it does not have", () => {
  mockDigest = { summary: null, createdAt: null, items: [] };
  render(<MatchesScreen audience="seeker" />);
  expect(screen.getByText("Standing by for new matches")).toBeTruthy();
  expect(screen.getByText("No matches yet")).toBeTruthy();
});

/**
 * Shortlisting a match.
 *
 * The ranked list used to be read-only — the one screen that tells an employer
 * who to talk to first, with nothing to do about it. These cover the three
 * paths the save takes, because the interesting one (no folders yet) is the one
 * that used to be a dead end reading "create a CV folder first".
 */
describe("shortlisting a matched candidate", () => {
  beforeEach(() => {
    mockFolders = { folders: [], addCandidate: jest.fn(), createFolder: jest.fn() };
  });

  it("is offered to employers and not to job seekers", () => {
    render(<MatchesScreen audience="seeker" />);
    expect(screen.queryByLabelText("Save")).toBeNull();

    screen.unmount();
    render(<MatchesScreen audience="employer" />);
    expect(screen.getAllByLabelText("Save").length).toBe(items.length);
  });

  it("creates the first folder instead of refusing to save", async () => {
    mockFolders.createFolder = jest.fn().mockResolvedValue("folder-1");
    render(<MatchesScreen audience="employer" />);

    fireEvent.press(screen.getAllByLabelText("Save")[0]);

    await waitFor(() => expect(mockFolders.createFolder).toHaveBeenCalledWith("Shortlist"));
    expect(mockFolders.addCandidate).toHaveBeenCalledWith("folder-1", items[0].id);
  });

  it("saves straight into the only folder there is, with no picker", async () => {
    mockFolders.folders = [{ id: "f1", name: "Designers", count: 2 }];
    render(<MatchesScreen audience="employer" />);

    fireEvent.press(screen.getAllByLabelText("Save")[0]);

    await waitFor(() => expect(mockFolders.addCandidate).toHaveBeenCalledWith("f1", items[0].id));
    expect(mockFolders.createFolder).not.toHaveBeenCalled();
    expect(screen.getByText(`${items[0].title} → Designers`)).toBeTruthy();
  });

  // A failure here used to be an alert over the list. It belongs on the card.
  it("reports a failure inline rather than over the list", async () => {
    mockFolders.folders = [{ id: "f1", name: "Designers", count: 2 }];
    mockFolders.addCandidate = jest.fn().mockRejectedValue(new Error("row violates row-level security policy"));
    render(<MatchesScreen audience="employer" />);

    fireEvent.press(screen.getAllByLabelText("Save")[0]);

    await waitFor(() => expect(screen.getByText("row violates row-level security policy")).toBeTruthy());
  });
});
