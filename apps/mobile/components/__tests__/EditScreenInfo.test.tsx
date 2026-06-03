import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";
import EditScreenInfo from "../EditScreenInfo";

jest.mock("../ExternalLink", () => ({
  ExternalLink: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

describe("EditScreenInfo", () => {
  it("renders the path and Expo helper copy", () => {
    render(<EditScreenInfo path="app/example.tsx" />);

    expect(screen.getByText("app/example.tsx")).toBeOnTheScreen();
    expect(screen.getByText(/Open up the code/i)).toBeOnTheScreen();
    expect(screen.getByText(/automatically update/i)).toBeOnTheScreen();
  });
});
