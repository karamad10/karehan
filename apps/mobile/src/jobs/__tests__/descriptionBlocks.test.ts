import { descriptionBlocks } from "../JobDetailRefresh";

jest.mock("../../ui", () => ({}));

test("splits headed blocks and lists", () => {
  const b = descriptionBlocks("We are hiring.\n\nResponsibilities:\n- Build things\n- Ship things\n\nRequirements\n• 5+ years");
  expect(b).toEqual([
    { heading: null, lines: ["We are hiring."], list: false },
    { heading: "Responsibilities", lines: ["Build things", "Ship things"], list: true },
    { heading: "Requirements", lines: ["5+ years"], list: true },
  ]);
});

test("a single paragraph is one unheaded block", () => {
  expect(descriptionBlocks("x")).toEqual([{ heading: null, lines: ["x"], list: false }]);
});

test("a long first line is not a heading", () => {
  const b = descriptionBlocks("You will join a team that ships every week across the GCC\nand more");
  expect(b[0].heading).toBeNull();
});
