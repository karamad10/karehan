import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import PostJob from "../post-job";

const mockBack = jest.fn();
const mockCreate = jest.fn(() => Promise.resolve("new-id"));
const mockUpdate = jest.fn(() => Promise.resolve());
let mockParams: Record<string, string> = {};
let mockClients: { id: string; name: string; logo_url: string | null }[] = [];

jest.mock("expo-router", () => ({
  useRouter: () => ({ back: mockBack, push: jest.fn() }),
  useLocalSearchParams: () => mockParams,
}));
jest.mock("../../../src/jobs/useEmployerJobs", () => ({
  useEmployerJobs: () => ({ createJob: mockCreate, updateJob: mockUpdate }),
}));
jest.mock("../../../src/billing/useSubscription", () => ({
  useSubscription: () => ({ plan: "premium" }),
}));
jest.mock("../../../src/jobs/categories", () => ({
  fetchCategories: () => Promise.resolve(["Engineering", "Logistics"]),
}));
jest.mock("../../../src/profile/skills", () => ({ searchPredefined: () => Promise.resolve([]) }));
jest.mock("../../../src/lib/useAppSettings", () => ({ useGenderPreferenceEnabled: () => false }));
jest.mock("../../../src/employer/useClientCompanies", () => ({
  useClientCompanies: () => ({ data: mockClients }),
}));
jest.mock("../../../src/employer/JobDescriptionAssist", () => ({ JobDescriptionAssist: () => null }));
jest.mock("../../../src/lib/supabase", () => ({
  supabase: {
    from: () => ({
      select: () => ({
        eq: () => ({ single: () => Promise.resolve({ data: null }), then: (r: any) => r({ data: [] }) }),
      }),
    }),
  },
}));

beforeEach(() => {
  mockParams = {};
  mockClients = [];
  mockBack.mockClear();
  mockCreate.mockClear();
});


/** Lets the categories fetch settle, so no state lands after the test ends. */
const settle = () => waitFor(() => expect(screen.getByText("Select")).toBeOnTheScreen());

/** Fills in what step 1 requires: a title and a category. */
async function completeStepOne() {
  fireEvent.changeText(screen.getByLabelText("Job title"), "Fleet Supervisor");
  // Category is a search-select, so it is chosen the way a user chooses it.
  await settle();
  fireEvent.press(screen.getByText("Select"));
  fireEvent.press(await screen.findByText("Engineering"));
}

describe("posting a job", () => {
  // The form was one 24-field column. The first screen now asks four questions.
  it("opens on the first step and shows where the employer is", async () => {
    render(<PostJob />);
    expect(screen.getByText("The role")).toBeOnTheScreen();
    expect(screen.getByText(/Step 1 of 5/)).toBeOnTheScreen();
    await settle();
  });

  it("does not show later steps' fields up front", async () => {
    render(<PostJob />);
    expect(screen.getByText("Job title")).toBeOnTheScreen();
    expect(screen.queryByText("Description")).toBeNull();
    expect(screen.queryByText("Application deadline")).toBeNull();
    await settle();
  });

  // Previously the only signal was "Please fix the highlighted fields above",
  // printed at the bottom of two screens of scroll after submitting.
  it("refuses to advance past a step with an invalid field", async () => {
    render(<PostJob />);
    await settle();
    fireEvent.press(screen.getByText("Continue"));
    await waitFor(() => expect(screen.getByText(/Step 1 of 5/)).toBeOnTheScreen());
  });

  it("blocks on the step that is actually incomplete, not at the end", async () => {
    render(<PostJob />);
    await settle();
    fireEvent.changeText(screen.getByLabelText("Job title"), "Fleet Supervisor");
    fireEvent.press(screen.getByText("Continue"));
    // Title alone is not enough — the category is still empty.
    await waitFor(() => expect(screen.getByText(/Step 1 of 5/)).toBeOnTheScreen());
  });

  it("advances once the step's own fields are valid", async () => {
    render(<PostJob />);
    await completeStepOne();
    fireEvent.press(screen.getByText("Continue"));
    await waitFor(() => expect(screen.getByText(/Step 2 of 5/)).toBeOnTheScreen());
    expect(screen.getByText("Place and pay")).toBeOnTheScreen();
  });

  it("offers a way back that does not lose what was typed", async () => {
    render(<PostJob />);
    await completeStepOne();
    fireEvent.press(screen.getByText("Continue"));
    await waitFor(() => expect(screen.getByText(/Step 2 of 5/)).toBeOnTheScreen());
    fireEvent.press(screen.getByText("Back"));
    await waitFor(() => expect(screen.getByText(/Step 1 of 5/)).toBeOnTheScreen());
    expect(screen.getByDisplayValue("Fleet Supervisor")).toBeOnTheScreen();
  });

  it("only offers Post job on the last step", async () => {
    render(<PostJob />);
    expect(screen.queryByText("Post job")).toBeNull();
    expect(screen.getByText("Continue")).toBeOnTheScreen();
    await settle();
  });

  it("lets an employer editing an existing job jump straight to any step", async () => {
    mockParams = { id: "job-1" };
    render(<PostJob />);
    await settle();
    // Every step is already filled in, so the bar is fully navigable rather
    // than forcing five taps to reach the salary.
    fireEvent.press(screen.getByLabelText(/Publish — Step 5/));
    await waitFor(() => expect(screen.getByText(/Step 5 of 5/)).toBeOnTheScreen());
    expect(screen.getByText("Save changes")).toBeOnTheScreen();
  });

  it("will not let a new job skip ahead over steps it has never validated", async () => {
    render(<PostJob />);
    fireEvent.press(screen.getByLabelText(/Publish — Step 5/));
    expect(screen.getByText(/Step 1 of 5/)).toBeOnTheScreen();
    await settle();
  });

  // Agencies post for clients; an ordinary employer never sees the choice.
  it("asks who the job is for only when the organisation has clients", async () => {
    render(<PostJob />);
    expect(screen.queryByText("Posting for")).toBeNull();
    await settle();
  });

  it("offers to keep a chosen client confidential", async () => {
    mockClients = [{ id: "client-1", name: "Gulf Logistics", logo_url: null }];
    render(<PostJob />);
    expect(screen.getByText("Posting for")).toBeOnTheScreen();
    expect(screen.queryByText("Keep the client confidential")).toBeNull();
    await settle();
    fireEvent.press(screen.getByText("Our company"));
    fireEvent.press(await screen.findByText("Gulf Logistics"));
    expect(await screen.findByText("Keep the client confidential")).toBeOnTheScreen();
  });
});
