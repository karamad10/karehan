import { render, screen } from "@testing-library/react-native";
import { APPLICATION_STATUSES, statusMeta } from "@talentsouq/shared";
import { StatusPill } from "../StatusPill";

it("renders the status label", () => {
  render(<StatusPill status="under_review" />);
  expect(screen.getByText("Under review")).toBeOnTheScreen();
});

// The variant->colour map used to be keyed by `string`, so a status added to the
// shared enum rendered `undefined.bg` and crashed. This walks every status.
it("renders every application status, including the new funnel stages", () => {
  for (const status of APPLICATION_STATUSES) {
    const view = render(<StatusPill status={status} />);
    expect(screen.getByText(statusMeta(status).label)).toBeOnTheScreen();
    view.unmount();
  }
});
