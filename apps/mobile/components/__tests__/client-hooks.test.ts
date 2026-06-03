import { useClientOnlyValue } from "../useClientOnlyValue";
import { useColorScheme } from "../useColorScheme";

const mockUseColorSchemeCore = jest.fn();

jest.mock("react-native", () => ({
  useColorScheme: () => mockUseColorSchemeCore(),
}));

describe("template hooks", () => {
  it("returns the client value on native", () => {
    expect(useClientOnlyValue("server", "client")).toBe("client");
  });

  it("normalizes an unspecified native colour scheme to light", () => {
    mockUseColorSchemeCore.mockReturnValue("unspecified");

    expect(useColorScheme()).toBe("light");
  });

  it("returns the concrete native colour scheme", () => {
    mockUseColorSchemeCore.mockReturnValue("dark");

    expect(useColorScheme()).toBe("dark");
  });
});
