import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SetNewPasswordScreen from "../set-new-password";

const mockSetNewPassword = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ setNewPassword: mockSetNewPassword }) }));

beforeEach(() => {
  jest.clearAllMocks();
  mockSetNewPassword.mockResolvedValue({});
});

it("rejects mismatched passwords and does not submit", async () => {
  render(<SetNewPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("New password"), "Sup3rSecret");
  fireEvent.changeText(screen.getByLabelText("Confirm password"), "different");
  fireEvent.press(screen.getByText("Update password"));
  await waitFor(() => expect(screen.getByText(/do not match/i)).toBeOnTheScreen());
  expect(mockSetNewPassword).not.toHaveBeenCalled();
});

it("submits a valid matching password", async () => {
  render(<SetNewPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("New password"), "Sup3rSecret");
  fireEvent.changeText(screen.getByLabelText("Confirm password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Update password"));
  await waitFor(() => expect(mockSetNewPassword).toHaveBeenCalledWith("Sup3rSecret"));
});

it("shows success after a password update", async () => {
  render(<SetNewPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("New password"), "Sup3rSecret");
  fireEvent.changeText(screen.getByLabelText("Confirm password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Update password"));

  await waitFor(() => expect(screen.getByText(/password updated/i)).toBeOnTheScreen());
});

it("shows server errors from password updates", async () => {
  mockSetNewPassword.mockResolvedValueOnce({ error: "Session expired" });

  render(<SetNewPasswordScreen />);
  fireEvent.changeText(screen.getByLabelText("New password"), "Sup3rSecret");
  fireEvent.changeText(screen.getByLabelText("Confirm password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Update password"));

  await waitFor(() => expect(screen.getByText("Session expired")).toBeOnTheScreen());
});
