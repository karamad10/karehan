import { render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { MonoText } from "../StyledText";

describe("MonoText", () => {
  it("adds the bundled mono font family", () => {
    render(<MonoText>code</MonoText>);

    expect(StyleSheet.flatten(screen.getByText("code").props.style).fontFamily).toBe("SpaceMono");
  });
});
