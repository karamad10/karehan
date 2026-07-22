import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SignUpScreen from "../sign-up";

const mockSignUpWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signUpWithEmail: mockSignUpWithEmail, signInWithOAuth: mockSignInWithOAuth }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ replace: jest.fn() }), useLocalSearchParams: () => ({ role: "job_seeker" }) }));

it("shows an error for a short password and does not submit", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "short");
  fireEvent.press(screen.getByText("Create account"));
  await waitFor(() => expect(screen.getByText(/at least 8 characters/i)).toBeOnTheScreen());
  expect(mockSignUpWithEmail).not.toHaveBeenCalled();
});
