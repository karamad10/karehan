import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { Screen } from "../Screen";

describe("Screen", () => {
  it("renders children inside the shared screen shell", () => {
    render(<Screen><Text>Screen content</Text></Screen>);

    expect(screen.getByText("Screen content")).toBeOnTheScreen();
  });
});
