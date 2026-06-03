import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { ThemeProvider } from "../ThemeProvider";
import { useTheme } from "../useTheme";
import { tokens } from "../tokens";

function Consumer() {
  const theme = useTheme();
  return <Text>{theme.color.seeker}</Text>;
}

describe("ThemeProvider", () => {
  it("provides design tokens to descendants", () => {
    render(
      <ThemeProvider>
        <Consumer />
      </ThemeProvider>
    );

    expect(screen.getByText(tokens.color.seeker)).toBeOnTheScreen();
  });

  it("useTheme falls back to default tokens outside the provider", () => {
    render(<Consumer />);

    expect(screen.getByText(tokens.color.seeker)).toBeOnTheScreen();
  });
});
