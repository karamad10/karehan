import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { PageTitle } from "../PageTitle";

// PageTitle accepted `title` and `eyebrow` and rendered NEITHER — only a logo —
// so no tab screen displayed its own name. These lock that shut.
it("renders the title it is given", () => {
  render(<PageTitle title="Find your next role" />);
  // The title ends in the orange brand stop, which is part of the same line.
  expect(screen.getByText("Find your next role.")).toBeOnTheScreen();
});

it("ends the title with one brand stop in the accent orange", () => {
  render(<PageTitle title="Jobs" />);
  const stop = screen.getByText(".");
  expect(stop).toHaveStyle({ color: "#EA7C20" });
});

it("renders the eyebrow when provided", () => {
  render(<PageTitle title="Find candidates" eyebrow="Talent" />);
  expect(screen.getByText("Talent")).toBeOnTheScreen();
  expect(screen.getByText("Find candidates.")).toBeOnTheScreen();
});

it("renders the trailing slot", () => {
  render(<PageTitle title="Jobs" right={<Text>bell</Text>} />);
  expect(screen.getByText("bell")).toBeOnTheScreen();
});
