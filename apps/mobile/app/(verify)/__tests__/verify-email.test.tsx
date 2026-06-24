import { render, screen, fireEvent } from "@testing-library/react-native";
import VerifyEmailScreen from "../verify-email";

const mockSignOut = jest.fn();
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signOut: mockSignOut, resendVerification: jest.fn() }) }));
jest.mock("expo-router", () => ({ useLocalSearchParams: () => ({}) }));

it("shows verification guidance and a sign-out action", () => {
  render(<VerifyEmailScreen />);
  expect(screen.getByText(/verify your email/i)).toBeOnTheScreen();
  fireEvent.press(screen.getByText(/use a different account/i));
  expect(mockSignOut).toHaveBeenCalled();
});
