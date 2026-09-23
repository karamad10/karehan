import { render, screen, fireEvent } from "@testing-library/react-native";
import { StatStrip } from "../StatStrip";

const items = (values: number[]) => [
  { label: "Open positions", value: values[0], onPress: jest.fn() },
  { label: "New applications", value: values[1] },
  { label: "Offers pending", value: values[2] },
  { label: "Weekly interviews", value: values[3] },
];

it("puts every number on one strip, each with its own label", () => {
  render(<StatStrip items={items([3, 12, 1, 2])} quietLabel="Nothing new today" />);
  for (const [value, label] of [["3", "Open positions"], ["12", "New applications"], ["1", "Offers pending"], ["2", "Weekly interviews"]]) {
    expect(screen.getByText(value)).toBeOnTheScreen();
    expect(screen.getByText(label)).toBeOnTheScreen();
  }
});

// Four large zeros in a 2x2 grid was a third of the first screen saying nothing.
it("collapses to a single line when every value is zero", () => {
  render(<StatStrip items={items([0, 0, 0, 0])} quietLabel="Nothing new today" />);
  expect(screen.getByText("Nothing new today")).toBeOnTheScreen();
  expect(screen.queryByText("Open positions")).not.toBeOnTheScreen();
});

it("keeps the strip as soon as a single value is non-zero", () => {
  render(<StatStrip items={items([0, 1, 0, 0])} quietLabel="Nothing new today" />);
  expect(screen.queryByText("Nothing new today")).not.toBeOnTheScreen();
  expect(screen.getByText("Open positions")).toBeOnTheScreen();
});

it("keeps each cell tappable and screen-reader legible", () => {
  const cells = items([3, 12, 1, 2]);
  render(<StatStrip items={cells} quietLabel="Nothing new today" />);
  fireEvent.press(screen.getByLabelText("Open positions: 3"));
  expect(cells[0].onPress).toHaveBeenCalled();
  // A cell without an action is still read as one unit, not two loose strings.
  expect(screen.getByLabelText("New applications: 12")).toBeOnTheScreen();
});
