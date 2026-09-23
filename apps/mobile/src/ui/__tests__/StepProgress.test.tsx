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

/**
 * The bug this guards: on the last step of a fully filled-in form every segment
 * was `done`, so every segment was solid brand, and nothing on screen said
 * which step you were actually on.
 */
describe("showing where you are", () => {
  const styleOf = (node: any) => {
    const st = node.props.style;
    return Array.isArray(st) ? Object.assign({}, ...st.flat(Infinity).filter(Boolean)) : st;
  };
  // The segment bar is the single child View inside the pressable.
  const barFor = (label: string) => {
    const pressable = screen.getByLabelText(new RegExp(label));
    const bar = pressable.children.find(
      (c): c is Exclude<typeof c, string> => typeof c !== "string",
    );
    if (!bar) throw new Error(`no bar inside "${label}"`);
    return styleOf(bar);
  };

  it("marks the current step even when every step is complete", () => {
    render(
      <StepProgress steps={steps} index={2} onJump={jest.fn()} done={[true, true, true]} />,
    );
    const current = barFor("Publish — Step 3");
    const other = barFor("The role — Step 1");
    // Height, not colour: it survives greyscale and colour blindness, and it
    // survives every step being brand-coloured because all of them are done.
    expect(current.height).toBeGreaterThan(other.height);
  });

  it("still distinguishes visited steps from ones not yet reached", () => {
    render(
      <StepProgress steps={steps} index={1} onJump={jest.fn()} done={[true, false, false]} />,
    );
    expect(barFor("The role — Step 1").borderWidth).toBe(1);
    expect(barFor("Publish — Step 3").borderWidth).toBe(0);
  });
});
