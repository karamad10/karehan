import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Input } from "../Input";
import { tokens } from "../../theme/tokens";

describe("Input", () => {
  it("renders a labelled input and forwards text changes", () => {
    const onChangeText = jest.fn();

    render(<Input label="Email" value="" onChangeText={onChangeText} autoCapitalize="none" keyboardType="email-address" />);
    fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");

    expect(onChangeText).toHaveBeenCalledWith("a@b.com");
  });

  it("shows errors and switches the border colour to danger", () => {
    render(<Input label="Password" value="" onChangeText={jest.fn()} error="Required" />);

    const input = screen.getByLabelText("Password");
    expect(screen.getByText("Required")).toBeOnTheScreen();
    expect(StyleSheet.flatten(input.props.style).borderColor).toBe(tokens.color.danger);
  });

  it("uses the neutral border colour when there is no error", () => {
    render(<Input label="Name" value="" onChangeText={jest.fn()} />);

    expect(StyleSheet.flatten(screen.getByLabelText("Name").props.style).borderColor).toBe(tokens.color.border);
  });
});
