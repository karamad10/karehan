import { render, screen } from "@testing-library/react-native";
import { Avatar } from "../../ui";
import { ProfileHero } from "../ProfileHero";

it("keeps the profile avatar large and proportional to the identity rows", () => {
  render(
    <ProfileHero
      name="Pearl Logistics Hiring"
      roleLabel="Employer"
      subtitle="Logistics"
      location="Dubai"
      followers={12}
      following={8}
    />,
  );

  expect(screen.UNSAFE_getByType(Avatar).props.size).toBe(96);
  expect(screen.getByText("Pearl Logistics Hiring")).toHaveProp("numberOfLines", 2);
  expect(screen.getByText("Logistics")).toHaveProp("numberOfLines", 1);
  expect(screen.getByText("Dubai")).toHaveProp("numberOfLines", 1);
});
