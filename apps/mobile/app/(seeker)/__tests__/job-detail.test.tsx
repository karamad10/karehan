import { render } from "@testing-library/react-native";
import JobDetail from "../job-detail";

let mockParams: Record<string, string> = {};
jest.mock("expo-router", () => ({
  useLocalSearchParams: () => mockParams,
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

/** Like supabase-js: the request is only sent once someone waits for it. */
const mockSent = jest.fn();
jest.mock("../../../src/lib/supabase", () => ({
  supabase: {
    rpc: (name: string, args: unknown) => ({
      then: (done: (v: unknown) => void) => {
        mockSent(name, args);
        done({ data: null, error: null });
      },
    }),
  },
}));

jest.mock("../../../src/jobs/useJob", () => ({ useJob: () => ({ data: undefined, isLoading: true }) }));
jest.mock("../../../src/jobs/useJobFeed", () => ({ useJobFeed: () => ({ data: undefined }) }));
jest.mock("../../../src/jobs/useBookmarks", () => ({ useBookmarks: () => ({ isBookmarked: () => false, toggle: jest.fn() }) }));
jest.mock("../../../src/applications/useApplicationForJob", () => ({ useApplicationForJob: () => ({ data: undefined }) }));
jest.mock("../../../src/applications/useWithdrawApplication", () => ({ useWithdrawApplication: () => ({}) }));
jest.mock("../../../src/applications/useApply", () => ({ useApply: () => ({}) }));
jest.mock("../../../src/profile/useSeekerProfile", () => ({ useSeekerProfile: () => ({}) }));

beforeEach(() => mockSent.mockClear());

test("a job opened from a job match email is counted once", async () => {
  mockParams = { id: "job-1", src: "email", s: "send-1" };
  const view = await render(<JobDetail />);
  await view.rerender(<JobDetail />);
  expect(mockSent.mock.calls).toEqual([["log_job_match_click", { p_send_id: "send-1", p_job_id: "job-1" }]]);
});

test("a job opened from the app isn't counted as an email click", async () => {
  mockParams = { id: "job-1" };
  await render(<JobDetail />);
  expect(mockSent).not.toHaveBeenCalled();
});
