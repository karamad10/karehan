import type { ReactNode } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import CvMatchScreen from "../cv-match";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush, back: jest.fn() }) }));

let mockEnabled = true;
jest.mock("../../../src/lib/useAppSettings", () => ({ useCvMatchEnabled: () => mockEnabled }));

let mockSeeker: Record<string, unknown> = {};
const mockInvalidate = jest.fn();
jest.mock("../../../src/profile/useSeekerProfile", () => ({
  useSeekerProfile: () => ({
    uid: "u1",
    isLoading: false,
    invalidate: mockInvalidate,
    data: { seeker: mockSeeker, skills: [{ id: "s1", name: "Figma" }] },
  }),
}));
let mockHasCv = true;
jest.mock("../../../src/profile/useCvUpload", () => ({
  useCvUpload: () => ({ hasCv: mockHasCv, status: "idle", pct: 0 }),
}));
jest.mock("../../../src/ui/CvUploadField", () => ({ CvUploadField: () => null }));

const mockAddSkill = jest.fn((_name: string) => Promise.resolve());
jest.mock("../../../src/profile/skills", () => ({ addSkill: (n: string) => mockAddSkill(n) }));

const mockUpdate = jest.fn();
jest.mock("../../../src/lib/supabase", () => ({
  supabase: {
    from: () => ({
      update: (row: unknown) => {
        mockUpdate(row);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
  },
}));

const mockExtract = jest.fn();
const mockRank = jest.fn();
jest.mock("../../../src/match/api", () => {
  const actual = jest.requireActual("../../../src/match/api");
  return { ...actual, cvMatchExtract: (c: boolean) => mockExtract(c), cvMatchRank: (p: unknown) => mockRank(p) };
});

const read = {
  headline: "Senior Product Designer",
  seniority: "senior",
  totalExperienceYears: 8,
  skills: ["Figma", "Design Systems", "Prototyping"],
  certifications: [],
  educationLevel: "bachelors",
  fieldOfStudy: "Visual Communication",
  city: "Dubai",
  countryCode: "AE",
  languages: [],
  visaStatus: null,
  noticePeriod: null,
  expectedSalary: null,
  expectedSalaryCurrency: null,
  summary: "",
};
const job = {
  id: "j1", title: "Senior Product Designer", titleAr: null, company: "Rasm Studio", logoUrl: null, verified: true,
  locationText: "Dubai, UAE", locationMode: "hybrid", employmentType: "full_time", salaryMin: 24000, salaryMax: 32000,
  salaryCurrency: "AED", salaryPeriod: "month", isFeatured: false, createdAt: "2026-11-20T00:00:00Z",
};
const response = {
  profile: { ...read, visaStatus: "transferable", expectedSalary: 28000, expectedSalaryCurrency: "AED" },
  fromCv: read,
  cached: false,
  fallback: null,
  totalJobs: 1,
  results: [{
    job, score: 92, applied: false, reason: "4 of 4 skills · salary fits · 8 yrs experience",
    reasonParts: [{ code: "skills", matched: 4, total: 4 }, { code: "salary_fits" }, { code: "years", years: 8 }],
    matchedSkills: ["Figma", "Design Systems"], missingSkills: [],
  }],
};

function wrap(ui: ReactNode) {
  // gcTime Infinity: no cache-cleanup timer left running after the test.
  const qc = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockEnabled = true;
  mockHasCv = true;
  mockSeeker = { ai_cv_consent_at: null, cv_url: "u1/cv.pdf", headline: null, location: null };
  mockExtract.mockResolvedValue(response);
  mockRank.mockResolvedValue({ ...response, fromCv: undefined });
});

it("says so when CV Match is switched off", () => {
  mockEnabled = false;
  wrap(<CvMatchScreen />);
  expect(screen.getByText("CV Match isn't available yet")).toBeOnTheScreen();
});

it("asks for consent before the first read, then sends it", async () => {
  wrap(<CvMatchScreen />);
  const find = screen.getByText("Find my matches");
  fireEvent.press(find);
  expect(mockExtract).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText(/TalentSouq's AI \(Claude, by Anthropic\) reads my CV/));
  fireEvent.press(screen.getByText("Find my matches"));
  await waitFor(() => expect(mockExtract).toHaveBeenCalledWith(true));
});

it("does not ask again once consent is on file", async () => {
  mockSeeker = { ...mockSeeker, ai_cv_consent_at: "2026-12-01T00:00:00Z" };
  wrap(<CvMatchScreen />);
  expect(screen.queryByText(/reads my CV/)).toBeNull();
  fireEvent.press(screen.getByText("Find my matches"));
  await waitFor(() => expect(mockExtract).toHaveBeenCalledWith(false));
});

it("shows each job with its score and reason, and opens it", async () => {
  mockSeeker = { ...mockSeeker, ai_cv_consent_at: "2026-12-01T00:00:00Z" };
  wrap(<CvMatchScreen />);
  fireEvent.press(screen.getByText("Find my matches"));
  await screen.findByText(/Jobs that match your CV/);
  expect(screen.getByLabelText("Match score 92 out of 100")).toBeOnTheScreen();
  expect(screen.getByText("4 of 4 skills · salary fits · 8 yrs experience")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Rasm Studio · Dubai, UAE"));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(seeker)/job-detail", params: { id: "j1" } });
});

it("re-ranks with what the seeker corrects, without reading the CV again", async () => {
  mockSeeker = { ...mockSeeker, ai_cv_consent_at: "2026-12-01T00:00:00Z" };
  wrap(<CvMatchScreen />);
  fireEvent.press(screen.getByText("Find my matches"));
  await screen.findByText(/Jobs that match your CV/);
  fireEvent.press(screen.getByText("Edit"));
  fireEvent.changeText(screen.getByDisplayValue("Senior Product Designer"), "Design Lead");
  fireEvent.press(screen.getByText("Update matches"));
  await waitFor(() => expect(mockRank).toHaveBeenCalledWith(expect.objectContaining({ headline: "Design Lead", skills: ["Figma", "Design Systems", "Prototyping"] })));
  expect(mockExtract).toHaveBeenCalledTimes(1);
  // What the CV said survives the re-rank, so it can still be saved.
  await screen.findByText("Save these details to my profile");
});

it("explains a file it cannot read", async () => {
  mockSeeker = { ...mockSeeker, ai_cv_consent_at: "2026-12-01T00:00:00Z" };
  const { MatchError } = jest.requireActual("../../../src/match/api");
  mockExtract.mockRejectedValue(new MatchError("unsupported_format"));
  wrap(<CvMatchScreen />);
  fireEvent.press(screen.getByText("Find my matches"));
  expect(await screen.findByText("We can't read this file")).toBeOnTheScreen();
});

it("saves only the ticked details, and adds the new skills", async () => {
  mockSeeker = { ...mockSeeker, ai_cv_consent_at: "2026-12-01T00:00:00Z" };
  wrap(<CvMatchScreen />);
  fireEvent.press(screen.getByText("Find my matches"));
  fireEvent.press(await screen.findByText("Save these details to my profile"));
  // Untick the city.
  fireEvent.press(screen.getByText("City: Dubai"));
  fireEvent.press(screen.getByText("Save to my profile"));
  await screen.findByText("Saved to your profile");
  const row = mockUpdate.mock.calls[0][0];
  expect(row).toMatchObject({ headline: "Senior Product Designer", total_experience_years: 8, education_level: "bachelors" });
  expect(row).not.toHaveProperty("location");
  // Figma is already on the profile; the other two are new.
  expect(mockAddSkill.mock.calls.map((c) => c[0])).toEqual(["Design Systems", "Prototyping"]);
  expect(mockInvalidate).toHaveBeenCalled();
});

it("reads in Arabic", () => {
  const { inArabic } = jest.requireActual("../../../src/i18n/testing");
  wrap(inArabic(<CvMatchScreen />));
  expect(screen.getByText("اعرض الوظائف المناسبة لي")).toBeOnTheScreen();
});
