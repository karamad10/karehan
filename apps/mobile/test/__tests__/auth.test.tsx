import { render, screen } from "@testing-library/react-native";
import { Text } from "react-native";
import { createMockAuthValue, MockAuthProvider } from "../auth";
import { useAuth } from "../../src/auth/useAuth";

function Consumer() {
  const auth = useAuth();
  return <Text>{auth.status}:{auth.role ?? "none"}</Text>;
}

describe("mobile auth test helpers", () => {
  it("creates a signed-out auth value by default", () => {
    const auth = createMockAuthValue();

    expect(auth.status).toBe("signedOut");
    expect(auth.role).toBeNull();
    expect(auth.signInWithEmail).toEqual(expect.any(Function));
  });

  it("allows overrides for scenario-specific auth state", () => {
    const auth = createMockAuthValue({ status: "signedIn", role: "employer" });

    expect(auth.status).toBe("signedIn");
    expect(auth.role).toBe("employer");
  });

  it("provides auth context to a test component", () => {
    const auth = createMockAuthValue({ status: "signedIn", role: "job_seeker" });

    render(
      <MockAuthProvider value={auth}>
        <Consumer />
      </MockAuthProvider>
    );

    expect(screen.getByText("signedIn:job_seeker")).toBeOnTheScreen();
  });
});
