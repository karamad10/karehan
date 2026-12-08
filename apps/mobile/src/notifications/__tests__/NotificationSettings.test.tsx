import { render, screen } from "@testing-library/react-native";
import { NotificationSettings } from "../NotificationSettings";

let mockRole: "job_seeker" | "employer" = "job_seeker";
jest.mock("../../auth/useAuth", () => ({ useAuth: () => ({ userId: "u1", role: mockRole }) }));
jest.mock("../usePushRegistration", () => ({ enablePushNotifications: jest.fn() }));
jest.mock("../useNotificationPreferences", () => ({
  useNotificationPreferences: () => ({
    isLoading: false,
    set: jest.fn(),
    data: { push_enabled: true, app_status_updates: true, new_applicants: true, billing_alerts: true, job_alerts: true },
  }),
}));
jest.mock("../useEmailPreferences", () => ({
  useEmailPreferences: () => ({ data: { on: true, frequency: "daily" }, set: jest.fn() }),
}));

it("a job seeker sees only seeker notifications", () => {
  mockRole = "job_seeker";
  render(<NotificationSettings />);
  expect(screen.getByText("Application updates")).toBeOnTheScreen();
  expect(screen.getByText("Job match alerts")).toBeOnTheScreen();
  expect(screen.getByText("Job match emails")).toBeOnTheScreen();
  expect(screen.queryByText("New applicants")).toBeNull();
  expect(screen.queryByText("Billing & payments")).toBeNull();
});

it("an employer sees only employer notifications", () => {
  mockRole = "employer";
  render(<NotificationSettings />);
  expect(screen.getByText("New applicants")).toBeOnTheScreen();
  expect(screen.getByText("Billing & payments")).toBeOnTheScreen();
  expect(screen.queryByText("Application updates")).toBeNull();
  expect(screen.queryByText("Job match alerts")).toBeNull();
  expect(screen.queryByText("Job match emails")).toBeNull();
});
