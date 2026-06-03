import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Text } from "../Text";
import { tokens } from "../../theme/tokens";

describe("Text", () => {
  it("applies default typography from the theme", () => {
    render(<Text>Body</Text>);

    const style = StyleSheet.flatten(screen.getByText("Body").props.style);
    expect(style.color).toBe(tokens.color.text);
    expect(style.fontSize).toBe(tokens.font.md);
  });

  it("lets caller styles override defaults", () => {
    render(<Text style={{ color: "red", fontSize: 40 }}>Body</Text>);

    const style = StyleSheet.flatten(screen.getByText("Body").props.style);
    expect(style.color).toBe("red");
    expect(style.fontSize).toBe(40);
  });
});
