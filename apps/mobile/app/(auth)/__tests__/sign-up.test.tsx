import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SignUpScreen from "../sign-up";

const mockSignUpWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
const mockPush = jest.fn();
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signUpWithEmail: mockSignUpWithEmail, signInWithOAuth: mockSignInWithOAuth }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => ({ role: "job_seeker" }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSignUpWithEmail.mockResolvedValue({});
});

it("shows an error for a short password and does not submit", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "short");
  fireEvent.press(screen.getByText("Create account"));
  await waitFor(() => expect(screen.getByText(/at least 8 characters/i)).toBeOnTheScreen());
  expect(mockSignUpWithEmail).not.toHaveBeenCalled();
});

it("keeps the form open and shows confirmation feedback after signup", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Confirmation email sent")).toBeOnTheScreen());
  expect(screen.getByLabelText("Email")).toHaveProp("value", "new@b.com");
  expect(mockPush).not.toHaveBeenCalled();
});

it("shows an inline notice when the email already exists", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({
    error: "That email is already registered. Try logging in instead.",
  });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Email already registered")).toBeOnTheScreen());
  expect(mockPush).not.toHaveBeenCalled();
});

it("toggles password visibility inside the password input", () => {
  render(<SignUpScreen />);
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
  fireEvent.press(screen.getByLabelText("Show password"));
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", false);
  expect(screen.getByLabelText("Hide password")).toBeOnTheScreen();
});

it("shows Google signup without exposing Apple signup", () => {
  render(<SignUpScreen />);
  expect(screen.getByText("Google")).toBeOnTheScreen();
  expect(screen.queryByText("Apple")).not.toBeOnTheScreen();
});

// The notice is not enough on its own: the user's next move from here is the
// login screen, and making them find it in the page's third button was how a
// known address turned into a dead end.
it("offers a route to login when the email already exists", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({
    error: "That email is already registered. Try logging in instead.",
  });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Log in instead")).toBeOnTheScreen());
  fireEvent.press(screen.getByText("Log in instead"));
  expect(mockPush).toHaveBeenCalledWith("/(auth)/login");
});

// A project with enumeration protection turned off returns the raw GoTrue
// message instead of the sentinel. Same fact, same screen — it must not fall
// through to the generic red error box.
it("recognises the raw 'already registered' message too", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({ error: "User already registered" });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Email already registered")).toBeOnTheScreen());
});

it("shows a failed sign-up rather than pretending an email is on its way", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({ error: "Network error. Check your connection and try again." });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText(/network error/i)).toBeOnTheScreen());
  expect(screen.queryByText("Confirmation email sent")).not.toBeOnTheScreen();
});
