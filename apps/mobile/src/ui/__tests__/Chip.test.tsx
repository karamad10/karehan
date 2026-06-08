import { render, screen, fireEvent } from "@testing-library/react-native";
import { Chip } from "../Chip";
it("renders label and fires onRemove", () => {
  const onRemove = jest.fn();
  render(<Chip label="React" onRemove={onRemove} />);
  expect(screen.getByText("React")).toBeOnTheScreen();
  fireEvent.press(screen.getByLabelText("Remove React"));
  expect(onRemove).toHaveBeenCalled();
});
