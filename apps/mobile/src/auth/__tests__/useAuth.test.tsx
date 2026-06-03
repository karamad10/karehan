import { render } from "@testing-library/react-native";
import { Text } from "react-native";
import { AuthContext } from "../AuthProvider";
import { useAuth } from "../useAuth";

function Consumer() {
  const auth = useAuth();
  return <Text>{auth.status}</Text>;
}

describe("useAuth", () => {
  it("throws outside AuthProvider", () => {
    expect(() => render(<Consumer />)).toThrow("useAuth must be used within AuthProvider");
  });

  it("returns the context value inside a provider", () => {
    const value = {
      status: "signedOut" as const,
      role: null,
      signUpWithEmail: jest.fn(),
      signInWithEmail: jest.fn(),
      requestPasswordReset: jest.fn(),
      resendVerification: jest.fn(),
      setNewPassword: jest.fn(),
      signOut: jest.fn(),
      deleteAccount: jest.fn(),
      signInWithOAuth: jest.fn(),
    };

    const { getByText } = render(
      <AuthContext.Provider value={value}>
        <Consumer />
      </AuthContext.Provider>
    );

    expect(getByText("signedOut")).toBeOnTheScreen();
  });
});
