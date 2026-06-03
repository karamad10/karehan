import { fireEvent, render, screen } from "@testing-library/react-native";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { Platform, Text } from "react-native";
import { ExternalLink } from "../ExternalLink";

jest.mock("expo-router", () => {
  const { Pressable } = require("react-native");
  return {
    Link: ({
      children,
      onPress,
      ...props
    }: {
      children: ReactNode;
      onPress?: (event: { preventDefault: () => void }) => void;
    }) => (
      <Pressable accessibilityRole="link" onPress={onPress} {...props}>
        {children}
      </Pressable>
    ),
  };
});

jest.mock("expo-web-browser", () => ({
  openBrowserAsync: jest.fn(),
}));

const mockOpenBrowserAsync = jest.mocked(WebBrowser.openBrowserAsync);

describe("ExternalLink", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("opens links in an in-app browser on native", () => {
    jest.replaceProperty(Platform, "OS", "ios");
    const mockPreventDefault = jest.fn();

    render(<ExternalLink href="https://example.com"><Text>Docs</Text></ExternalLink>);
    fireEvent.press(screen.getByRole("link"), { preventDefault: mockPreventDefault });

    expect(mockPreventDefault).toHaveBeenCalledTimes(1);
    expect(mockOpenBrowserAsync).toHaveBeenCalledWith("https://example.com");
  });

  it("leaves web links to the browser default", () => {
    jest.replaceProperty(Platform, "OS", "web");

    render(<ExternalLink href="https://example.com"><Text>Docs</Text></ExternalLink>);
    fireEvent.press(screen.getByRole("link"));

    expect(mockOpenBrowserAsync).not.toHaveBeenCalled();
  });
});
