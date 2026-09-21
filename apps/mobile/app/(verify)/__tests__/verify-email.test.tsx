import { render, screen, fireEvent, waitFor, act } from "@testing-library/react-native";
import VerifyEmailScreen from "../verify-email";

const mockSignOut = jest.fn();
const mockResendVerification = jest.fn(async () => ({}) as { error?: string });
const mockVerifyEmailOtp = jest.fn(async () => ({}) as { error?: string });
let mockPendingEmail: string | null = "pending@b.com";
let mockParams: { email?: string } = {};

jest.mock("../../../src/auth/useAuth", () => ({
  useAuth: () => ({
    signOut: mockSignOut,
    resendVerification: mockResendVerification,
    verifyEmailOtp: mockVerifyEmailOtp,
    pendingVerificationEmail: mockPendingEmail,
  }),
}));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => mockParams }));

beforeEach(() => {
  jest.clearAllMocks();
  mockPendingEmail = "pending@b.com";
  mockParams = {};
  mockResendVerification.mockResolvedValue({});
  mockVerifyEmailOtp.mockResolvedValue({});
});

it("shows verification guidance and a sign-out action", () => {
  render(<VerifyEmailScreen />);
  expect(screen.getByText(/verify your email/i)).toBeOnTheScreen();
  fireEvent.press(screen.getByText(/use a different account/i));
  expect(mockSignOut).toHaveBeenCalled();
});

// The screen used to take the address from a route param only, so arriving
// here from sign-up — which has no param — hid the code field and the resend
// button entirely. That is the "resend isn't there" bug.
it("offers the code field and resend for the address sign-up is waiting on", async () => {
  render(<VerifyEmailScreen />);
  expect(screen.getByText(/pending@b.com/)).toBeOnTheScreen();
  expect(screen.getByLabelText("Verification code")).toBeOnTheScreen();

  fireEvent.press(screen.getByLabelText("Resend code"));
  await waitFor(() => expect(mockResendVerification).toHaveBeenCalledWith("pending@b.com"));
  expect(screen.getByText(/sent again/i)).toBeOnTheScreen();
});

it("prefers an explicit route param over the pending address", async () => {
  mockParams = { email: "from-link@b.com" };
  render(<VerifyEmailScreen />);
  fireEvent.press(screen.getByLabelText("Resend code"));
  await waitFor(() => expect(mockResendVerification).toHaveBeenCalledWith("from-link@b.com"));
});

it("counts down before a second resend and blocks it meanwhile", async () => {
  jest.useFakeTimers();
  try {
    render(<VerifyEmailScreen />);
    await act(async () => { fireEvent.press(screen.getByLabelText("Resend code")); });
    expect(screen.getByText("Resend code (30s)")).toBeOnTheScreen();

    fireEvent.press(screen.getByLabelText("Resend code (30s)"));
    expect(mockResendVerification).toHaveBeenCalledTimes(1);

    await act(async () => { jest.advanceTimersByTime(30_000); });
    expect(screen.getByText("Resend code")).toBeOnTheScreen();
  } finally {
    jest.useRealTimers();
  }
});

it("surfaces a resend failure instead of claiming an email was sent", async () => {
  mockResendVerification.mockResolvedValueOnce({ error: "Too many attempts. Please wait a minute and try again." });
  render(<VerifyEmailScreen />);
  fireEvent.press(screen.getByLabelText("Resend code"));
  await waitFor(() => expect(screen.getByText(/too many attempts/i)).toBeOnTheScreen());
  expect(screen.queryByText(/sent again/i)).not.toBeOnTheScreen();
});

it("verifies the entered code and surfaces a rejection", async () => {
  mockVerifyEmailOtp.mockResolvedValueOnce({ error: "Token has expired or is invalid" });
  render(<VerifyEmailScreen />);
  fireEvent.changeText(screen.getByLabelText("Verification code"), "12345678");
  fireEvent.press(screen.getByText("Verify"));
  await waitFor(() => expect(mockVerifyEmailOtp).toHaveBeenCalledWith("pending@b.com", "12345678"));
  expect(screen.getByText(/expired or is invalid/i)).toBeOnTheScreen();
});

it("rejects a half-typed code locally rather than round-tripping it", async () => {
  render(<VerifyEmailScreen />);
  fireEvent.changeText(screen.getByLabelText("Verification code"), "123");
  fireEvent.press(screen.getByText("Verify"));
  await waitFor(() => expect(screen.getByText(/enter the full code/i)).toBeOnTheScreen());
  expect(mockVerifyEmailOtp).not.toHaveBeenCalled();
});

it("still offers a resend path when no address is known", async () => {
  mockPendingEmail = null;
  render(<VerifyEmailScreen />);
  fireEvent.press(screen.getByLabelText("Resend code"));
  await waitFor(() => expect(screen.getByText(/don't know which address/i)).toBeOnTheScreen());
  expect(mockResendVerification).not.toHaveBeenCalled();
});
