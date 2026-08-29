import { render, screen, fireEvent } from "@testing-library/react-native";
import { HeaderIconButton } from "../HeaderIconButton";

const symbol = { ios: "bell", android: "notifications", web: "notifications" } as const;

it("is a real button with the label it was given", () => {
  const onPress = jest.fn();
  render(<HeaderIconButton symbol={symbol} label="Messages, 2 unread" onPress={onPress} />);
  fireEvent.press(screen.getByLabelText("Messages, 2 unread"));
  expect(onPress).toHaveBeenCalled();
});

it("shows a count, caps it at 9+, and hides at zero", () => {
  const { rerender } = render(<HeaderIconButton symbol={symbol} label="a" badge={3} />);
  expect(screen.getByText("3")).toBeOnTheScreen();

  rerender(<HeaderIconButton symbol={symbol} label="a" badge={42} />);
  expect(screen.getByText("9+")).toBeOnTheScreen();

  rerender(<HeaderIconButton symbol={symbol} label="a" badge={0} />);
  expect(screen.queryByText("0")).toBeNull();
});
