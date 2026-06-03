import { fireEvent, screen } from "@testing-library/react-native";

export function typeByLabel(label: string | RegExp, value: string) {
  fireEvent.changeText(screen.getByLabelText(label), value);
}

export function pressByText(text: string | RegExp) {
  fireEvent.press(screen.getByText(text));
}

export function expectVisibleText(text: string | RegExp) {
  expect(screen.getByText(text)).toBeOnTheScreen();
}
