import { Linking } from "react-native";
import { render, screen, fireEvent } from "@testing-library/react-native";
import { NewsStripe } from "../NewsStripe";
import type { JobNewsItem } from "../types";

const item: JobNewsItem = {
  id: "n1",
  title: "Gulf tech hiring up 18% this quarter",
  url: "https://example.com/story",
  source: "Arab News",
  publishedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
};

it("reads as news, not as a post", () => {
  render(<NewsStripe item={item} />);
  expect(screen.getByText("Jobs news")).toBeOnTheScreen();
  expect(screen.getByText(item.title)).toBeOnTheScreen();
  expect(screen.getByText("Arab News · 2d")).toBeOnTheScreen();
});

it("opens the story", () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(true as never);
  render(<NewsStripe item={item} />);
  fireEvent.press(screen.getByLabelText(`Jobs news: ${item.title}`));
  expect(open).toHaveBeenCalledWith("https://example.com/story");
  open.mockRestore();
});

it("omits the meta line when the source has no date", () => {
  render(<NewsStripe item={{ ...item, publishedAt: null }} />);
  expect(screen.getByText("Arab News")).toBeOnTheScreen();
});
