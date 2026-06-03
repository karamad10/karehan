import { fireEvent, render, screen } from "@testing-library/react-native";
import RoleScreen from "../role";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

beforeEach(() => {
  mockPush.mockClear();
});

it("offers both roles", () => {
  render(<RoleScreen />);
  expect(screen.getByText(/Job Seeker/i)).toBeOnTheScreen();
  expect(screen.getByText(/Employer/i)).toBeOnTheScreen();
});

it("routes to signup with the chosen role", () => {
  render(<RoleScreen />);

  fireEvent.press(screen.getByText(/Job Seeker/i));
  fireEvent.press(screen.getByText(/Employer/i));

  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(auth)/sign-up", params: { role: "job_seeker" } });
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(auth)/sign-up", params: { role: "employer" } });
});
