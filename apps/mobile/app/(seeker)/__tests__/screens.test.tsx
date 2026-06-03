import { render, screen } from "@testing-library/react-native";
import Applications from "../applications";
import Jobs from "../jobs";
import Profile from "../profile";
import Saved from "../saved";

describe("seeker screens", () => {
  it.each([
    ["Applications", Applications],
    ["Jobs", Jobs],
    ["Profile", Profile],
    ["Saved", Saved],
  ])("renders the %s placeholder", (title, Component) => {
    render(<Component />);

    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText("Coming soon.")).toBeOnTheScreen();
  });
});
