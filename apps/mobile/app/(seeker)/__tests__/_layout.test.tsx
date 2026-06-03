import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { Text } from "react-native";
import SeekerLayout from "../_layout";

const mockScreens: Array<{ name: string; title?: string }> = [];
let mockHeaderRight: (() => ReactNode) | undefined;

jest.mock("expo-router", () => ({
  Tabs: Object.assign(
    ({ children, screenOptions }: { children: ReactNode; screenOptions?: { headerRight?: () => ReactNode } }) => {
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

describe("SeekerLayout", () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockHeaderRight = undefined;
  });

  it("registers seeker tabs and header notification bell", () => {
    render(<SeekerLayout />);

    expect(mockScreens).toEqual([
      { name: "jobs", title: "Jobs" },
      { name: "saved", title: "Saved" },
      { name: "applications", title: "Applications" },
      { name: "profile", title: "Profile" },
    ]);
    expect(screen.getByLabelText("Notifications, 0 unread")).toBeOnTheScreen();
  });
});
