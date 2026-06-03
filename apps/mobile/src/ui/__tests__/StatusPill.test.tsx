import { render, screen } from "@testing-library/react-native";
import { StatusPill } from "../StatusPill";
it("renders the status label", () => { render(<StatusPill status="under_review" />); expect(screen.getByText("Under review")).toBeOnTheScreen(); });
