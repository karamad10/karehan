import type { ReactNode } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import CvView from "../cv-view";

const mockFetch = jest.fn();
const mockUnlink = jest.fn((_file: string) => Promise.resolve());
const mockConfig = jest.fn((_options: { path: string }) => ({ fetch: mockFetch }));
jest.mock("react-native-blob-util", () => ({
  __esModule: true,
  default: {
    fs: { dirs: { CacheDir: "/cache" }, unlink: (f: string) => mockUnlink(f) },
    config: (o: { path: string }) => mockConfig(o),
  },
}));

type PdfProps = { source: { uri: string }; onError: (reason: unknown) => void };
const mockPdf = jest.fn((_props: PdfProps) => null);
jest.mock("react-native-pdf", () => ({ __esModule: true, default: (p: PdfProps) => mockPdf(p) }));
const mockCapture = jest.fn();
jest.mock("@sentry/react-native", () => ({ captureException: (...args: unknown[]) => mockCapture(...args) }));
jest.mock("expo-web-browser", () => ({ openBrowserAsync: jest.fn() }));

const mockSign = jest.fn((path: string) =>
  Promise.resolve({ data: { signedUrl: `https://files.test/${path}?token=t` }, error: null }));
jest.mock("../../../src/lib/supabase", () => ({
  supabase: { storage: { from: () => ({ createSignedUrl: (p: string) => mockSign(p) }) } },
  SUPABASE_URL: "https://files.test",
  SUPABASE_ANON_KEY: "anon",
}));

let mockCv = "u1/cv.pdf";
jest.mock("../../../src/profile/useSeekerProfile", () => ({
  useSeekerProfile: () => ({ uid: "u1", data: { seeker: { cv_url: mockCv } } }),
}));
jest.mock("react-native-safe-area-context", () => {
  const actual = jest.requireActual("react-native-safe-area-context");
  return {
    ...actual,
    SafeAreaView: ({ children }: { children: ReactNode }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  };
});

const answer = (status: number) => ({ info: () => ({ status }) });

beforeEach(() => {
  jest.clearAllMocks();
  mockCv = "u1/cv.pdf";
});

it("shows the downloaded file, and deletes it when the viewer closes", async () => {
  mockFetch.mockResolvedValue(answer(200));
  const view = render(<CvView />);
  await waitFor(() => expect(mockPdf).toHaveBeenCalled());
  const file = mockConfig.mock.calls[0]![0].path;
  expect(file).toMatch(/^\/cache\/cv-view-.+\.pdf$/);
  expect(mockPdf.mock.calls[0]![0].source).toEqual({ uri: `file://${file}` });
  expect(mockUnlink).not.toHaveBeenCalled();
  view.unmount();
  expect(mockUnlink).toHaveBeenCalledWith(file);
});

it.each([
  ["no connection", () => mockFetch.mockRejectedValueOnce(new Error("offline")), "offline"],
  ["the server refuses", () => mockFetch.mockResolvedValueOnce(answer(400)), "Download failed (400)"],
])("offers a retry and reports the reason when %s, without leaving a file behind", async (_name, fail, reason) => {
  fail();
  render(<CvView />);
  fireEvent.press(await screen.findByText("Retry"));
  expect(mockCapture).toHaveBeenCalledTimes(1);
  expect(mockCapture).toHaveBeenCalledWith(
    expect.objectContaining({ message: reason }),
    { tags: { feature: "cv-view", step: "download" } },
  );
  const failed = mockConfig.mock.calls[0]![0].path;
  expect(mockUnlink).toHaveBeenCalledWith(failed);

  await waitFor(() => expect(mockConfig).toHaveBeenCalledTimes(2));
  // A name of its own, so cleaning up the first attempt can't touch the second.
  expect(mockConfig.mock.calls[1]![0].path).not.toBe(failed);
});

it("reports a file that downloads but can't be shown", async () => {
  mockFetch.mockResolvedValue(answer(200));
  render(<CvView />);
  await waitFor(() => expect(mockPdf).toHaveBeenCalled());
  // The native side passes a plain value, not always an Error.
  act(() => mockPdf.mock.calls[0]![0].onError("file not in PDF format"));
  expect(await screen.findByText("Retry")).toBeTruthy();
  expect(mockCapture).toHaveBeenCalledWith(
    expect.objectContaining({ message: "file not in PDF format" }),
    { tags: { feature: "cv-view", step: "display" } },
  );
});

it("doesn't report a failure after the viewer closed", async () => {
  let fail!: (reason: Error) => void;
  mockFetch.mockReturnValue(new Promise((_resolve, reject) => { fail = reject; }));
  const view = render(<CvView />);
  await waitFor(() => expect(mockFetch).toHaveBeenCalled());
  view.unmount();
  await act(async () => fail(new Error("offline")));
  expect(mockCapture).not.toHaveBeenCalled();
});

it("deletes a download that finishes after the viewer closed", async () => {
  let finish!: (value: unknown) => void;
  mockFetch.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
  const view = render(<CvView />);
  await waitFor(() => expect(mockFetch).toHaveBeenCalled());
  view.unmount();
  await act(async () => finish(answer(200)));
  expect(mockUnlink).toHaveBeenCalledWith(mockConfig.mock.calls[0]![0].path);
  expect(mockPdf).not.toHaveBeenCalled();
});

it("opens a Word CV outside the app instead of downloading it", async () => {
  mockCv = "u1/cv.docx";
  render(<CvView />);
  expect(await screen.findByText("Open CV")).toBeTruthy();
  expect(mockFetch).not.toHaveBeenCalled();
});
