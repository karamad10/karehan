import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SignUpScreen from "../sign-up";

const mockSignUpWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
const mockPush = jest.fn();
const mockReplace = jest.fn();
let mockRole = "job_seeker";
jest.mock("../../../src/auth/useAuth", () => ({
  useAuth: () => ({ signUpWithEmail: mockSignUpWithEmail, signInWithOAuth: mockSignInWithOAuth }),
}));
jest.mock("expo-router", () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
  useLocalSearchParams: () => ({ role: mockRole }),
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = "job_seeker";
  mockSignUpWithEmail.mockResolvedValue({});
  mockSignInWithOAuth.mockResolvedValue({});
});

it("shows an error for a short password and does not submit", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "short");
  fireEvent.press(screen.getByText("Create account"));
  await waitFor(() => expect(screen.getByText(/at least 8 characters/i)).toBeOnTheScreen());
  expect(mockSignUpWithEmail).not.toHaveBeenCalled();
});

it("creates an account and navigates to verification", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(mockSignUpWithEmail).toHaveBeenCalledWith("a@b.com", "Sup3rSecret", "job_seeker"));
  expect(mockReplace).toHaveBeenCalledWith("/(verify)/verify-email");
});

it("shows server errors and does not navigate", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({ error: "Email already registered" });

  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Email already registered")).toBeOnTheScreen());
  expect(mockReplace).not.toHaveBeenCalled();
});

it("navigates to login for existing accounts", () => {
  render(<SignUpScreen />);

  fireEvent.press(screen.getByText("I already have an account"));

  expect(mockPush).toHaveBeenCalledWith("/(auth)/login");
});

it("starts social signup with the selected role", () => {
  mockRole = "employer";

  render(<SignUpScreen />);
  fireEvent.press(screen.getByText("Continue with Google"));
  fireEvent.press(screen.getByText("Continue with Apple"));

  expect(mockSignInWithOAuth).toHaveBeenCalledWith("google", "employer");
  expect(mockSignInWithOAuth).toHaveBeenCalledWith("apple", "employer");
});
