import { render, screen, fireEvent } from "@testing-library/react-native";
import { StepProgress } from "../StepProgress";

const steps = [
  { key: "a", label: "The role" },
  { key: "b", label: "Place and pay" },
  { key: "c", label: "Publish" },
];

it("says where you are and what the current step is called", () => {
  render(<StepProgress steps={steps} index={1} onJump={jest.fn()} />);
  expect(screen.getByText(/Step 2 of 3/)).toBeOnTheScreen();
  expect(screen.getByText("Place and pay")).toBeOnTheScreen();
});

it("jumps to a step when its segment is pressed", () => {
  const onJump = jest.fn();
  render(<StepProgress steps={steps} index={2} onJump={onJump} />);
  fireEvent.press(screen.getByLabelText(/The role — Step 1/));
  expect(onJump).toHaveBeenCalledWith(0);
});

// A wizard that lets you jump forward over unvalidated fields is a wizard that
// fails at the end instead of at the step that caused it.
it("refuses a jump the form has not unlocked", () => {
  const onJump = jest.fn();
  render(<StepProgress steps={steps} index={0} onJump={onJump} canJump={(i) => i <= 0} />);
  fireEvent.press(screen.getByLabelText(/Publish — Step 3/));
  expect(onJump).not.toHaveBeenCalled();
});

it("marks completed steps in the accessible label", () => {
  render(<StepProgress steps={steps} index={1} onJump={jest.fn()} done={[true, false, false]} />);
  expect(screen.getByLabelText("The role — Step 1 ✓")).toBeOnTheScreen();
});

it("appends the caption the form supplies", () => {
  render(<StepProgress steps={steps} index={0} onJump={jest.fn()} caption="2 left" />);
  expect(screen.getByText(/2 left/)).toBeOnTheScreen();
});
