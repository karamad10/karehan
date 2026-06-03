import { render, screen } from "@testing-library/react-native";
import { CompletenessRing } from "../CompletenessRing";
it("shows the percentage and is accessible", () => {
  render(<CompletenessRing percent={70} />);
  expect(screen.getByText("70")).toBeOnTheScreen();
  expect(screen.getByLabelText("Profile 70% complete")).toBeOnTheScreen();
});
