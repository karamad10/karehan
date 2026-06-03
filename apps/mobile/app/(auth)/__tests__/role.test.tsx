import { render, screen } from "@testing-library/react-native";
import RoleScreen from "../role";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

it("offers both roles", () => {
  render(<RoleScreen />);
  expect(screen.getByText(/Job Seeker/i)).toBeOnTheScreen();
  expect(screen.getByText(/Employer/i)).toBeOnTheScreen();
});
