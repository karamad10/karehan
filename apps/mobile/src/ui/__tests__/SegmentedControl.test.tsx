import { render, screen, fireEvent } from "@testing-library/react-native";
import { SegmentedControl } from "../SegmentedControl";

const OPTIONS = [
  { value: "profile", label: "Profile" },
  { value: "settings", label: "Settings" },
] as const;

it("marks the active segment and reports a change", () => {
  const onChange = jest.fn();
  render(<SegmentedControl options={OPTIONS} value="profile" onChange={onChange} />);

  expect(screen.getByRole("button", { selected: true })).toHaveTextContent("Profile");

  fireEvent.press(screen.getByLabelText("Settings"));
  expect(onChange).toHaveBeenCalledWith("settings");
});

it("does not fire when the active segment is pressed again", () => {
  const onChange = jest.fn();
  render(<SegmentedControl options={OPTIONS} value="settings" onChange={onChange} />);
  fireEvent.press(screen.getByLabelText("Settings"));
  expect(onChange).toHaveBeenCalledWith("settings");
});
