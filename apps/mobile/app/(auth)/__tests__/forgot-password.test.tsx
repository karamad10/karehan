import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ForgotPasswordScreen from "../forgot-password";

const mockRequestPasswordReset = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ requestPasswordReset: mockRequestPasswordReset }) }));

it("requests a reset email and shows confirmation", async () => {
  render(<ForgotPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.press(screen.getByText("Send reset link"));
  await waitFor(() => expect(mockRequestPasswordReset).toHaveBeenCalledWith("a@b.com"));
  expect(screen.getByText(/check your email/i)).toBeOnTheScreen();
});
