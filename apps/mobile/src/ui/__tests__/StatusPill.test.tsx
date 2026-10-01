import { render, screen } from "@testing-library/react-native";
import { APPLICATION_STATUSES, statusMeta } from "@talentsouq/shared";
import { StatusPill } from "../StatusPill";
import { inArabic } from "../../i18n/testing";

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

// Report RPT-2026-014 §7: "Submitted" and "Not selected" showed in English in
// the Arabic app, and the tallied form ("Submitted · 1") could never match a key.
it("renders every status in Arabic, tallied or not", () => {
  for (const status of APPLICATION_STATUSES) {
    const plain = render(inArabic(<StatusPill status={status} />));
    expect(screen.queryByText(/[A-Za-z]/)).toBeNull();
    plain.unmount();
    const tallied = render(inArabic(<StatusPill status={status} count={3} />));
    expect(screen.getByText(/ · 3$/)).toBeOnTheScreen();
    expect(screen.queryByText(/[A-Za-z]/)).toBeNull();
    tallied.unmount();
  }
});
