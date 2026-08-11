import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import LoginScreen from "../login";

const mockSignInWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
jest.mock("../../../src/auth/useAuth", () => ({ useAuth: () => ({ signInWithEmail: mockSignInWithEmail, signInWithOAuth: mockSignInWithOAuth }) }));
jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

it("submits valid credentials", async () => {
  render(<LoginScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Log in"));
  await waitFor(() => expect(mockSignInWithEmail).toHaveBeenCalledWith("a@b.com", "Sup3rSecret"));
});
