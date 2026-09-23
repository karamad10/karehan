import { render, screen } from "@testing-library/react-native";
import { Chip, Tag } from "../Chip";
import { Badge } from "../Badge";
import { tokens } from "../../theme/tokens";

/**
 * Shape and size, asserted rather than eyeballed.
 *
 * Every chip, tag and badge in the app used `radius.pill`, which on a 36–40pt
 * control is a full semicircle at each end. They are soft rectangles now, and
 * these tests are what stops one of them drifting back to a capsule or to a
 * fifth bespoke radius.
 */
/** The nearest ancestor <View> of a label, flattened — i.e. the box itself. */
const boxAround = (label: string) => {
  let node: any = screen.getByText(label);
  while (node && node.type !== "View") node = node.parent;
  if (!node) throw new Error(`no box around "${label}"`);
  const s = node.props.style;
  return Array.isArray(s) ? Object.assign({}, ...s.flat(Infinity).filter(Boolean)) : s;
};

describe("chip geometry", () => {
  it("is never a capsule", () => {
    render(<Chip label="Engineering" onPress={jest.fn()} />);
    const box = boxAround("Engineering");
    expect(box.borderRadius).toBe(tokens.radius.chip);
    expect(box.borderRadius).toBeLessThan(tokens.radius.pill);
  });

  it("clears the tap-target minimum on its own box, not on hitSlop", () => {
    render(<Chip label="Shortlisted" onPress={jest.fn()} />);
    expect(boxAround("Shortlisted").minHeight).toBeGreaterThanOrEqual(40);
  });

  // A selected chip has to survive greyscale and a glance: fill alone is not
  // enough when the tint is a pale wash of the brand.
  it("carries selection on the border weight as well as the fill", () => {
    render(<Chip label="Interview" selected onPress={jest.fn()} />);
    const box = boxAround("Interview");
    expect(box.backgroundColor).toBe(tokens.color.primaryTint);
    expect(box.borderWidth).toBeGreaterThan(1);
  });

  it("gives a read-only tag the same corner as a chip", () => {
    render(<Tag label="AutoCAD" />);
    expect(boxAround("AutoCAD").borderRadius).toBe(tokens.radius.chip);
  });

  it("keeps a badge square-ish too", () => {
    render(<Badge label="Live" tone="success" />);
    expect(boxAround("Live").borderRadius).toBe(tokens.radius.xs);
  });
});
