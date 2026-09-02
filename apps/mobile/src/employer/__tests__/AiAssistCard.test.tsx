import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AiAssistCard } from "../AiAssistCard";

jest.mock("../useRecruiterAi", () => ({
  useRecruiterAi: () => ({
    costOf: () => 1,
    canAfford: () => true,
    remaining: 10,
  }),
}));

it("shows and disables a loader for the request launched by this card", async () => {
  let finish!: (value: string) => void;
  const run = jest.fn(() => new Promise<string>((resolve) => { finish = resolve; }));

  render(
    <AiAssistCard
      feature="candidate_summary"
      run={run}
      render={(result) => <>{result}</>}
    />,
  );

  fireEvent.press(screen.getByLabelText("Generate"));
  expect(run).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText("Generate").props.accessibilityState).toEqual({ busy: true, disabled: true });

  await act(async () => finish("Ready"));
  expect(screen.getByLabelText("Regenerate").props.accessibilityState).toEqual({ busy: false, disabled: false });
});
