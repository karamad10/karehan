import { render, screen } from "@testing-library/react-native";
import { AuthHeader } from "../AuthHeader";
import { inArabic } from "../../i18n/testing";

// Report RPT-2026-014 §7: "by Triovate" should appear everywhere the brand does.
it("signs every auth screen with the parent brand, in Latin in both languages", () => {
  render(inArabic(<AuthHeader eyebrow="Get started" title="Create your account" />));
  expect(screen.getByText("TalentSouq")).toBeOnTheScreen();
  expect(screen.getByText("by Triovate")).toBeOnTheScreen();
});
