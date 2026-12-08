import { act, renderHook } from "@testing-library/react-native";

import { STARTUP_UPDATE_LIMIT_MS, useStartupUpdate } from "../useStartupUpdate";

jest.mock("expo-updates", () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
  reloadAsync: jest.fn(),
}));

const mockUpdates = jest.requireMock("expo-updates") as Record<"checkForUpdateAsync" | "fetchUpdateAsync" | "reloadAsync", jest.Mock>;

/** Let the check → fetch → reload chain run (several awaits deep). */
const flush = () =>
  act(async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  });

describe("useStartupUpdate", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
  });
  afterEach(() => {
    jest.useRealTimers();
  });

  it("shows the app at once when there is no update", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue({ isAvailable: false });
    const { result } = renderHook(() => useStartupUpdate());
    await flush();
    expect(result.current).toBe(true);
    expect(mockUpdates.reloadAsync).not.toHaveBeenCalled();
  });

  it("downloads and reloads into a new update", async () => {
    mockUpdates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
    mockUpdates.fetchUpdateAsync.mockResolvedValue({ isNew: true });
    const { result } = renderHook(() => useStartupUpdate());
    await flush();
    expect(mockUpdates.reloadAsync).toHaveBeenCalledTimes(1);
    expect(result.current).toBe(false);
  });

  it("gives up after the limit and never reloads mid-session", async () => {
    let finishFetch: (v: { isNew: boolean }) => void = () => {};
    mockUpdates.checkForUpdateAsync.mockResolvedValue({ isAvailable: true });
    mockUpdates.fetchUpdateAsync.mockReturnValue(new Promise((r) => (finishFetch = r)));
    const { result } = renderHook(() => useStartupUpdate());
    await flush();
    expect(result.current).toBe(false);
    await act(async () => {
      jest.advanceTimersByTime(STARTUP_UPDATE_LIMIT_MS);
    });
    expect(result.current).toBe(true);
    finishFetch({ isNew: true });
    await flush();
    expect(mockUpdates.reloadAsync).not.toHaveBeenCalled();
  });

  it("starts anyway when the check fails", async () => {
    mockUpdates.checkForUpdateAsync.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useStartupUpdate());
    await flush();
    expect(result.current).toBe(true);
  });
});
