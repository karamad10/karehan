import { render, screen, fireEvent } from "@testing-library/react-native";
import { Button } from "../Button";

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
