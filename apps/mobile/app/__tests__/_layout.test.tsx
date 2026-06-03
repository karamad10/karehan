import { render, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import type { Role } from "@karehan/shared";
import type { AuthStatus } from "../../src/lib/routeForStatus";
import RootLayout from "../_layout";

const mockReplace = jest.fn();
let mockSegments: string[] = ["(auth)", "login"];
let mockAuth: { status: AuthStatus; role: Role | null } = { status: "signedOut", role: null };

jest.mock("expo-router", () => ({
  Slot: () => null,
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments,
}));

jest.mock("../../src/auth/AuthProvider", () => ({
  AuthProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

jest.mock("../../src/auth/useAuth", () => ({
  useAuth: () => mockAuth,
}));

describe("RootLayout guard", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSegments = ["(auth)", "login"];
    mockAuth = { status: "signedOut", role: null };
  });

  it("redirects users when their current route group does not match status", async () => {
    render(<RootLayout />);

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/(auth)/role"));
  });

  it("does not redirect while loading", async () => {
    mockAuth = { status: "loading", role: null };

    render(<RootLayout />);

    await waitFor(() => expect(mockReplace).not.toHaveBeenCalled());
  });

  it("does not redirect when already inside the target route group", async () => {
    mockSegments = ["(seeker)", "profile"];
    mockAuth = { status: "signedIn", role: "job_seeker" };

    render(<RootLayout />);

    await waitFor(() => expect(mockReplace).not.toHaveBeenCalled());
  });
});
