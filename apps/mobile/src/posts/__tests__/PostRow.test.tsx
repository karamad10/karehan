import { render, screen, fireEvent } from "@testing-library/react-native";
import { PostRow } from "../PostRow";
import type { UserPost } from "../types";

jest.mock("../../auth/useAuth", () => ({ useAuth: () => ({ userId: "viewer" }) }));
// The real menu talks to the database; here it only needs to show up or not.
jest.mock("../../safety/SafetyMenu", () => {
  const { Text } = require("react-native");
  return { SafetyMenu: ({ target }: { target: { id: string } }) => <Text>{`safety:${target.id}`}</Text> };
});

const post = (over: Partial<UserPost> = {}): UserPost => ({
  id: "p1",
  author_id: "u1",
  author_role: "employer",
  author_name: "Pearl Logistics",
  author_avatar_url: null,
  body: "We are hiring three backend engineers in Amman.",
  image_url: null,
  image_layout: "cropped",
  images: [],
  is_highlighted: false,
  created_at: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
  ...over,
});

it("shows the author, a compact age, and the body", () => {
  render(<PostRow post={post()} />);
  expect(screen.getByText("Pearl Logistics")).toBeOnTheScreen();
  expect(screen.getByText("Employer · 3h")).toBeOnTheScreen();
  expect(screen.getByText(/three backend engineers/)).toBeOnTheScreen();
});

it("passes ids up, so the list can hold one handler for every row", () => {
  const onMessage = jest.fn();
  const onPressAuthor = jest.fn();
  render(<PostRow post={post()} canMessage onMessage={onMessage} onPressAuthor={onPressAuthor} />);

  fireEvent.press(screen.getByLabelText("Pearl Logistics"));
  expect(onPressAuthor).toHaveBeenCalledWith("u1");

  // The author's display name rides along so the conversation screen can title
  // itself before the thread exists — it is created on the first send now.
  fireEvent.press(screen.getByLabelText("Message"));
  expect(onMessage).toHaveBeenCalledWith("p1", "Pearl Logistics");
});

it("hides Message on your own post", () => {
  render(<PostRow post={post()} canMessage={false} onMessage={jest.fn()} />);
  expect(screen.queryByLabelText("Message")).toBeNull();
});

it("collapses a long body behind Show more and expands it back", () => {
  render(<PostRow post={post({ body: "x".repeat(400) })} />);
  const body = screen.getByText("x".repeat(400));
  expect(body).toHaveProp("numberOfLines", 6);

  fireEvent.press(screen.getByText("Show more"));
  expect(screen.getByText("x".repeat(400)).props.numberOfLines).toBeUndefined();
  expect(screen.getByText("Show less")).toBeOnTheScreen();
});

it("leaves a short body uncollapsed and offers no toggle", () => {
  render(<PostRow post={post()} />);
  expect(screen.queryByText("Show more")).toBeNull();
});

it("marks a highlighted post as Premium", () => {
  render(<PostRow post={post({ is_highlighted: true })} />);
  expect(screen.getByText("Premium")).toBeOnTheScreen();
});

it("offers report and block on someone else's post, not on your own", () => {
  const { rerender } = render(<PostRow post={post()} />);
  expect(screen.getByText("safety:p1")).toBeOnTheScreen();
  rerender(<PostRow post={post({ author_id: "viewer" })} />);
  expect(screen.queryByText("safety:p1")).toBeNull();
});
