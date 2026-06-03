import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import EmployerLayout from "../_layout";

const mockScreens: Array<{ name: string; title?: string }> = [];
let mockHeaderRight: (() => React.ReactNode) | undefined;

jest.mock("expo-router", () => ({
  Tabs: Object.assign(
    ({ children, screenOptions }: { children: React.ReactNode; screenOptions?: { headerRight?: () => React.ReactNode } }) => {
      mockHeaderRight = screenOptions?.headerRight;
      return <>{children}<>{mockHeaderRight?.()}</></>;
    },
    {
      Screen: ({ name, options }: { name: string; options?: { title?: string } }) => {
        mockScreens.push({ name, title: options?.title });
        return <Text>{options?.title}</Text>;
      },
    }
  ),
}));

describe("EmployerLayout", () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockHeaderRight = undefined;
  });

  it("registers employer tabs and header notification bell", () => {
    render(<EmployerLayout />);

    expect(mockScreens).toEqual([
      { name: "dashboard", title: "Dashboard" },
      { name: "jobs", title: "My Jobs" },
      { name: "applicants", title: "Applicants" },
      { name: "profile", title: "Profile" },
    ]);
    expect(screen.getByLabelText("Notifications, 0 unread")).toBeOnTheScreen();
  });
});
