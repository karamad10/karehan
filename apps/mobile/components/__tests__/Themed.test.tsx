import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import Colors from "@/constants/Colors";
import { Text, useThemeColor, View } from "../Themed";

const mockUseColorScheme = jest.fn();

jest.mock("../useColorScheme", () => ({
  useColorScheme: () => mockUseColorScheme(),
}));

describe("Themed components", () => {
  beforeEach(() => {
    mockUseColorScheme.mockReturnValue("light");
  });

  it("uses explicit theme colours before palette colours", () => {
    expect(useThemeColor({ light: "tomato", dark: "navy" }, "text")).toBe("tomato");
  });

  it("falls back to the active palette colour", () => {
    mockUseColorScheme.mockReturnValue("dark");

    expect(useThemeColor({}, "background")).toBe(Colors.dark.background);
  });

  it("styles text with the active text colour", () => {
    render(<Text>Readable</Text>);

    expect(StyleSheet.flatten(screen.getByText("Readable").props.style).color).toBe(Colors.light.text);
  });

  it("styles views with the active background colour", () => {
    render(<View testID="surface" />);

    expect(StyleSheet.flatten(screen.getByTestId("surface").props.style).backgroundColor).toBe(Colors.light.background);
  });
});
