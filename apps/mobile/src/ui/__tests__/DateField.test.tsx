import { render, screen, fireEvent } from "@testing-library/react-native";
import { Platform } from "react-native";
import { DateField } from "../DateField";
import { DateTimeField } from "../DateTimeField";

// The iOS sheet: its tap areas must not be accessibility elements, or the
// title, the picker and Done fold into one element VoiceOver (and the
// end-to-end tests) can't get inside.
describe("date sheets on iOS", () => {
  const os = Platform.OS;
  beforeAll(() => { Platform.OS = "ios"; });
  afterAll(() => { Platform.OS = os; });

  it("DateField: Done is reachable on its own and saves the date", () => {
    const onChange = jest.fn();
    render(<DateField mode="date" label="Date of birth" value="2000-05-15" onChange={onChange} />);
    fireEvent.press(screen.getAllByLabelText(/Date of birth/)[0]);
    expect(screen.getByTestId("date-sheet").props.accessible).toBe(false);
    expect(screen.getByTestId("date-sheet-backdrop").props.accessible).toBe(false);
    fireEvent.press(screen.getByText("Done"));
    expect(onChange).toHaveBeenCalledWith("2000-05-15");
  });

  it("DateTimeField: the sheet is not one folded element either", () => {
    render(<DateTimeField label="Interview time" value={new Date(2030, 0, 2, 10, 0)} onChange={jest.fn()} />);
    fireEvent.press(screen.getAllByLabelText(/Interview time/)[0]);
    expect(screen.getByTestId("date-sheet").props.accessible).toBe(false);
    expect(screen.getByTestId("date-sheet-backdrop").props.accessible).toBe(false);
  });
});
