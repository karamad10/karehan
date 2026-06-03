import { render, screen, fireEvent } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import { Button } from "../Button";
import { tokens } from "../../theme/tokens";

it("renders label and fires onPress", () => {
  const onPress = jest.fn();
  render(<Button label="Continue" onPress={onPress} />);
  fireEvent.press(screen.getByText("Continue"));
  expect(onPress).toHaveBeenCalledTimes(1);
});

it("does not fire onPress when disabled", () => {
  const onPress = jest.fn();
  render(<Button label="Continue" onPress={onPress} disabled />);
  fireEvent.press(screen.getByText("Continue"));
  expect(onPress).not.toHaveBeenCalled();
});

it("does not fire onPress while loading", () => {
  const onPress = jest.fn();
  render(<Button label="Continue" onPress={onPress} loading />);
  fireEvent.press(screen.getByRole("button"));
  expect(onPress).not.toHaveBeenCalled();
});

it("uses the employer accent and disabled colours", () => {
  const { rerender } = render(<Button label="Continue" onPress={jest.fn()} accent="employer" />);
  expect(StyleSheet.flatten(screen.getByRole("button").props.style).backgroundColor).toBe(tokens.color.employer);

  rerender(<Button label="Continue" onPress={jest.fn()} disabled />);
  expect(StyleSheet.flatten(screen.getByRole("button").props.style).backgroundColor).toBe(tokens.color.border);
});
