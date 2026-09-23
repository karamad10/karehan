import { render } from "@testing-library/react-native";
import { SkylineArt } from "../SkylineArt";
import { ThemeProvider } from "../../theme/ThemeProvider";

// The hero is the first thing a reviewer opens from the store listing, and the
// art is drawn rather than loaded, so a broken path here is a broken screen.
it("draws the skyline", () => {
  const { toJSON } = render(
    <ThemeProvider>
      <SkylineArt />
    </ThemeProvider>,
  );
  expect(toJSON()).toBeTruthy();
});
