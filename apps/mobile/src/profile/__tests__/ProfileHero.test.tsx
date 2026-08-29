import { render, screen, fireEvent } from "@testing-library/react-native";
import { Avatar } from "../../ui";
import { ProfileHero } from "../ProfileHero";

const base = {
  name: "Pearl Logistics Hiring",
  roleLabel: "Employer",
  subtitle: "Logistics",
  location: "Dubai",
  followers: 12,
  following: 8,
};

it("keeps the profile avatar large and proportional to the identity rows", () => {
  render(<ProfileHero {...base} />);

  expect(screen.UNSAFE_getByType(Avatar).props.size).toBe(96);
  expect(screen.getByText("Pearl Logistics Hiring")).toHaveProp("numberOfLines", 2);
  expect(screen.getByText("Logistics")).toHaveProp("numberOfLines", 1);
  expect(screen.getByText("Dubai")).toHaveProp("numberOfLines", 1);
});

it("shows every identity field it was given", () => {
  render(<ProfileHero {...base} />);
  expect(screen.getByText("Employer")).toBeOnTheScreen();
  expect(screen.getByText("12")).toBeOnTheScreen();
  expect(screen.getByText("8")).toBeOnTheScreen();
});

it("omits the optional rows rather than rendering blanks", () => {
  render(<ProfileHero {...base} subtitle={null} location={null} />);
  expect(screen.queryByText("Logistics")).toBeNull();
  expect(screen.queryByText("Dubai")).toBeNull();
});

it("opens the follower and following lists", () => {
  const onFollowers = jest.fn();
  const onFollowing = jest.fn();
  render(<ProfileHero {...base} onFollowers={onFollowers} onFollowing={onFollowing} />);

  fireEvent.press(screen.getByLabelText("Followers: 12"));
  expect(onFollowers).toHaveBeenCalled();

  fireEvent.press(screen.getByLabelText("Following: 8"));
  expect(onFollowing).toHaveBeenCalled();
});

it("only offers the photo editor on your own profile", () => {
  const onEditAvatar = jest.fn();
  const { rerender } = render(<ProfileHero {...base} />);
  expect(screen.queryByLabelText("Edit photo")).toBeNull();

  rerender(<ProfileHero {...base} onEditAvatar={onEditAvatar} />);
  fireEvent.press(screen.getByLabelText("Edit photo"));
  expect(onEditAvatar).toHaveBeenCalled();
});
