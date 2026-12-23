import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import ForgotPasswordScreen from "../forgot-password";

const mockRequestPasswordReset = jest.fn(async () => ({}) as { error?: string });
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ requestPasswordReset: mockRequestPasswordReset }) }));

it("requests a reset email and shows confirmation", async () => {
  render(<ForgotPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.press(screen.getByText("Send reset link"));
  await waitFor(() => expect(mockRequestPasswordReset).toHaveBeenCalledWith("a@b.com"));
  expect(screen.getByText(/check your email/i)).toBeOnTheScreen();
  expect(screen.getByText(/spam folder/i)).toBeOnTheScreen();
});

// The screen used to `await` the request and show "Check your email"
// regardless — a rate limit or a dead connection read as success and the user
// waited for an email that was never sent.
it("shows a failed request instead of a fake confirmation", async () => {
  mockRequestPasswordReset.mockResolvedValueOnce({ error: "Too many attempts. Please wait a minute and try again." });
  render(<ForgotPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.press(screen.getByText("Send reset link"));
  await waitFor(() => expect(screen.getByText(/too many attempts/i)).toBeOnTheScreen());
  expect(screen.queryByText(/check your email/i)).not.toBeOnTheScreen();
});
