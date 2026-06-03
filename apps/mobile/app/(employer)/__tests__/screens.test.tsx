import { render, screen } from "@testing-library/react-native";
import Applicants from "../applicants";
import Dashboard from "../dashboard";
import EmployerJobs from "../jobs";
import EmployerProfile from "../profile";

describe("employer screens", () => {
  it.each([
    ["Applicants", Applicants],
    ["Dashboard", Dashboard],
    ["My Jobs", EmployerJobs],
    ["Profile", EmployerProfile],
  ])("renders the %s placeholder", (title, Component) => {
    render(<Component />);

    expect(screen.getByText(title)).toBeOnTheScreen();
    expect(screen.getByText("Coming soon.")).toBeOnTheScreen();
  });
});
