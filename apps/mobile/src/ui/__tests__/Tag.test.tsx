import { render, screen, fireEvent } from "@testing-library/react-native";
import { Chip, Tag, TagList } from "../Chip";

it("a read-only Tag is not pressable", () => {
  render(<Tag label="TypeScript" />);
  expect(screen.getByText("TypeScript")).toBeOnTheScreen();
  // The bug this split fixes: read-only skill pills used to render as Chips in
  // the interactive "selected" tint, directly under real filter chips.
  expect(screen.queryByRole("button")).toBeNull();
});

it("an interactive Chip reports its selected state", () => {
  const onPress = jest.fn();
  render(<Chip label="Remote" selected onPress={onPress} />);
  const button = screen.getByRole("button", { selected: true });
  fireEvent.press(button);
  expect(onPress).toHaveBeenCalled();
});

it("Chip is unselected by default", () => {
  render(<Chip label="Remote" onPress={() => {}} />);
  expect(screen.getByRole("button", { selected: false })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { selected: true })).toBeNull();
});

it("TagList caps the row and summarises the remainder", () => {
  render(<TagList items={["React", "Node", "SQL", "Go", "Rust"]} max={3} />);
  expect(screen.getByText("React")).toBeOnTheScreen();
  expect(screen.getByText("SQL")).toBeOnTheScreen();
  expect(screen.queryByText("Go")).toBeNull();
  expect(screen.getByText("+2 more")).toBeOnTheScreen();
});

it("TagList shows everything when it fits", () => {
  render(<TagList items={["React", "Node"]} max={3} />);
  expect(screen.queryByText(/more/)).toBeNull();
});
