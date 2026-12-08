import { Alert } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafetyMenu } from "../SafetyMenu";

const mockReport = jest.fn();
const mockBlock = jest.fn();
const mockUnblock = jest.fn();
let mockBlocked = false;
jest.mock("../useSafety", () => ({
  useSafety: () => ({
    report: { mutate: mockReport },
    block: { mutate: mockBlock },
    unblock: { mutate: mockUnblock },
    isBlocked: () => mockBlocked,
  }),
}));

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockBlocked = false;
});
afterEach(() => jest.useRealTimers());

/** Sheet runs the chosen action once it has closed. */
const choose = (label: string | RegExp) => {
  fireEvent.press(screen.getByText(label));
  act(() => jest.advanceTimersByTime(1000));
};

it("reports with the reason chosen, then offers to block", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  render(<SafetyMenu target={{ type: "post", id: "p1" }} user={{ id: "u2", name: "Rami" }} />);
  fireEvent.press(screen.getByLabelText("Report or block"));
  choose("Report post");
  choose("Scam or asks for money");

  expect(mockReport).toHaveBeenCalledWith({ type: "post", id: "p1", reason: "scam" }, expect.anything());
  mockReport.mock.calls[0][1].onSuccess();
  expect(alert).toHaveBeenCalledWith(
    "Thanks for reporting",
    expect.stringContaining("within 24 hours"),
    expect.arrayContaining([expect.objectContaining({ text: "Block Rami" })]),
  );
});

it("blocks only after confirming", () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  const onBlocked = jest.fn();
  render(<SafetyMenu variant="link" target={{ type: "profile", id: "u2" }} user={{ id: "u2", name: "Rami" }} onBlocked={onBlocked} />);
  fireEvent.press(screen.getByText("Report or block"));
  choose("Block Rami");
  expect(mockBlock).not.toHaveBeenCalled();

  const buttons = alert.mock.calls[0][2] as { text: string; onPress?: () => void }[];
  buttons.find((b) => b.text === "Block")!.onPress!();
  expect(mockBlock).toHaveBeenCalledWith("u2", expect.anything());
  mockBlock.mock.calls[0][1].onSuccess();
  expect(onBlocked).toHaveBeenCalled();
});

it("offers Unblock for someone already blocked", () => {
  mockBlocked = true;
  render(<SafetyMenu target={{ type: "thread", id: "t1" }} user={{ id: "u2", name: "Rami" }} />);
  fireEvent.press(screen.getByLabelText("Report or block"));
  choose("Unblock Rami");
  expect(mockUnblock).toHaveBeenCalledWith("u2", expect.anything());
});
