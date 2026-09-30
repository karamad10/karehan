import { render, screen } from "@testing-library/react-native";
import RoleScreen from "../role";
import { inArabic } from "../../../src/i18n/testing";

jest.mock("expo-router", () => ({ useRouter: () => ({ push: jest.fn() }) }));

it("offers both roles", () => {
  render(<RoleScreen />);
  expect(screen.getByText(/Job Seeker/i)).toBeOnTheScreen();
  expect(screen.getByText(/Employer/i)).toBeOnTheScreen();
});

// Report RPT-2026-014 §7/§10: one tagline across product and site, and the
// "by Triovate" signature.
it("uses the single product tagline and the Triovate signature", () => {
  render(<RoleScreen />);
  expect(screen.getByText("Opportunity meets ambition.")).toBeOnTheScreen();
  expect(screen.queryByText("Find Talent. Build Futures.")).toBeNull();
  expect(screen.getByText("by Triovate")).toBeOnTheScreen();
  expect(screen.getByText(/the Gulf and Syria/)).toBeOnTheScreen();
});

it("renders the tagline in Arabic and keeps the signature Latin", () => {
  render(inArabic(<RoleScreen />));
  expect(screen.getByText("الفرصة تلتقي بالطموح.")).toBeOnTheScreen();
  expect(screen.getByText(/الخليج وسوريا/)).toBeOnTheScreen();
  expect(screen.getByText("by Triovate")).toBeOnTheScreen();
});
