import { render, screen } from "@testing-library/react-native";
import { NotificationBell } from "../NotificationBell";

it("renders an accessible bell with unread count", () => {
  render(<NotificationBell unread={3} />);
  expect(screen.getByLabelText("Notifications, 3 unread")).toBeOnTheScreen();
});
