import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { CardCarousel } from "../CardCarousel";

it("renders every card on the rail under its label", () => {
  render(
    <CardCarousel label="More for your team">
      <Text>Employer branding</Text>
      <Text>Subscription & credits</Text>
    </CardCarousel>,
  );
  expect(screen.getByText("More for your team")).toBeOnTheScreen();
  expect(screen.getByText("Employer branding")).toBeOnTheScreen();
  expect(screen.getByText("Subscription & credits")).toBeOnTheScreen();
});

it("works without a label", () => {
  render(<CardCarousel><Text>Only card</Text></CardCarousel>);
  expect(screen.getByText("Only card")).toBeOnTheScreen();
});
