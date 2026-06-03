import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import LoginScreen from "../login";

const mockSignInWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
const mockPush = jest.fn();
jest.mock("../../../src/auth/useAuth", () => ({
  useAuth: () => ({ signInWithEmail: mockSignInWithEmail, signInWithOAuth: mockSignInWithOAuth }),
}));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSignInWithEmail.mockResolvedValue({});
  mockSignInWithOAuth.mockResolvedValue({});
});

it("submits valid credentials", async () => {
  render(<LoginScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Log in"));
  await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalledWith("a@b.com", "Sup3rSecret"));
});

it("shows validation errors and does not submit invalid credentials", async () => {
  render(<LoginScreen />);

  fireEvent.press(screen.getByText("Log in"));

  await waitFor(() => expect(screen.getByText(/invalid email/i)).toBeOnTheScreen());
  expect(screen.getByText(/password is required/i)).toBeOnTheScreen();
  expect(mockSignInWithEmail).not.toHaveBeenCalled();
});

it("shows server errors from email sign-in", async () => {
  mockSignInWithEmail.mockResolvedValueOnce({ error: "Invalid login credentials" });

  render(<LoginScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Log in"));

  await waitFor(() => expect(screen.getByText("Invalid login credentials")).toBeOnTheScreen());
});

it("navigates to forgot password", () => {
  render(<LoginScreen />);

  fireEvent.press(screen.getByText("Forgot password?"));

  expect(mockPush).toHaveBeenCalledWith("/(auth)/forgot-password");
});

it("starts social sign-in with both providers", () => {
  render(<LoginScreen />);

  fireEvent.press(screen.getByText("Continue with Google"));
  fireEvent.press(screen.getByText("Continue with Apple"));

  expect(mockSignInWithOAuth).toHaveBeenCalledWith("google");
  expect(mockSignInWithOAuth).toHaveBeenCalledWith("apple");
});
