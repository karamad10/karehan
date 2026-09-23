import { render, screen, fireEvent } from "@testing-library/react-native";
import { CommandCenterGrid } from "../CommandCenterGrid";
import { allowedActions, visibleActions, type CommandContext } from "../commandCenterActions";
import type { CommandCenterState } from "../useCommandCenter";

const mockPush = jest.fn();
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }) }));

const context: CommandContext = {
  canPostJobs: true,
  isPremium: true,
  canManageMembers: true,
  canManageBilling: true,
};

const toggle = jest.fn();
const state = (hidden: string[] = []): CommandCenterState => {
  const set = new Set(hidden);
  return {
    all: allowedActions(context),
    visible: visibleActions(context, set),
    hidden: set,
    loaded: true,
    toggle,
    reset: jest.fn(),
    paramsFor: (action) => action.params,
  };
};

beforeEach(() => jest.clearAllMocks());

it("navigates on a tap when not editing", () => {
  render(<CommandCenterGrid state={state()} editing={false} />);
  fireEvent.press(screen.getByText("CV folders"));
  expect(mockPush).toHaveBeenCalledWith({ pathname: "/(employer)/folders", params: undefined });
});

it("groups the actions rather than listing two dozen tiles flat", () => {
  render(<CommandCenterGrid state={state()} editing={false} />);
  for (const group of ["Hiring", "Sourcing", "Communication", "Account & billing"]) {
    expect(screen.getByText(group)).toBeOnTheScreen();
  }
});

it("leaves out what the user hid", () => {
  render(<CommandCenterGrid state={state(["feed"])} editing={false} />);
  expect(screen.queryByText("Community")).not.toBeOnTheScreen();
});

// A hidden tile has to be reachable to be brought back, so edit mode lists
// everything the account may reach — hidden included.
it("shows hidden tiles again in edit mode, and toggles instead of navigating", () => {
  render(<CommandCenterGrid state={state(["feed"])} editing />);
  const tile = screen.getByText("Community");
  expect(tile).toBeOnTheScreen();
  fireEvent.press(tile);
  expect(toggle).toHaveBeenCalledWith("feed");
  expect(mockPush).not.toHaveBeenCalled();
});

it("refuses to toggle the tile that cannot be hidden", () => {
  render(<CommandCenterGrid state={state()} editing />);
  fireEvent.press(screen.getByText("Plans & billing"));
  expect(toggle).not.toHaveBeenCalled();
});
