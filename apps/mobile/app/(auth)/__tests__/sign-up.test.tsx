import { render, screen, fireEvent, waitFor } from "@testing-library/react-native";
import SignUpScreen from "../sign-up";
import { inArabic } from "../../../src/i18n/testing";

const mockSignUpWithEmail = jest.fn(async () => ({}));
const mockSignInWithOAuth = jest.fn(async () => ({}));
const mockTurnOff = jest.fn(async () => {});
const mockPush = jest.fn();
jest.mock("../../../src/auth/useAuth", () => ({
  useAuth: () => ({ signUpWithEmail: mockSignUpWithEmail, signInWithOAuth: mockSignInWithOAuth, turnOffJobMatchEmails: mockTurnOff }),
}));
let mockParams: Record<string, string> = { role: "job_seeker" };
jest.mock("expo-router", () => ({ useRouter: () => ({ push: mockPush }), useLocalSearchParams: () => mockParams }));

/** Tick the Terms box: every way to create an account needs it (guideline 1.2). */
const agree = () => fireEvent.press(screen.getByText(/I agree to the Terms of Use/));

beforeEach(() => {
  jest.clearAllMocks();
  mockParams = { role: "job_seeker" };
  mockSignUpWithEmail.mockResolvedValue({});
});

// Report RPT-2026-014 §7: the seeker path showed the employer's line.
it("shows the seeker line to a job seeker", () => {
  render(<SignUpScreen />);
  expect(screen.getByText("Find the right opportunity for your future.")).toBeOnTheScreen();
  expect(screen.queryByText(/Hire faster/)).toBeNull();
});

it("shows the employer line to an employer", () => {
  mockParams = { role: "employer" };
  render(<SignUpScreen />);
  expect(screen.getByText("Hire faster. Post once, reach everyone.")).toBeOnTheScreen();
  expect(screen.queryByText("Find the right opportunity for your future.")).toBeNull();
});

it("shows the recruiter line to an individual recruiter", () => {
  mockParams = { role: "employer", kind: "individual" };
  render(<SignUpScreen />);
  expect(screen.getByText("Search verified talent across MENA. No company account needed.")).toBeOnTheScreen();
});

it("renders the seeker subtitle in Arabic", () => {
  render(inArabic(<SignUpScreen />));
  expect(screen.getByText("اعثر على الفرصة المناسبة لمستقبلك.")).toBeOnTheScreen();
});

it("shows an error for a short password and does not submit", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Email"), "a@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "short");
  agree();
  fireEvent.press(screen.getByText("Create account"));
  await waitFor(() => expect(screen.getByText(/at least 8 characters/i)).toBeOnTheScreen());
  expect(mockSignUpWithEmail).not.toHaveBeenCalled();
});

it("keeps the form open and shows confirmation feedback after signup", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  agree();
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Confirmation email sent")).toBeOnTheScreen());
  expect(screen.getByLabelText("Email")).toHaveProp("value", "new@b.com");
  expect(mockPush).not.toHaveBeenCalled();
});

it("shows an inline notice when the email already exists", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({
    error: "That email is already registered. Try logging in instead.",
  });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  agree();
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Email already registered")).toBeOnTheScreen());
  expect(mockPush).not.toHaveBeenCalled();
});

it("toggles password visibility inside the password input", () => {
  render(<SignUpScreen />);
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", true);
  fireEvent.press(screen.getByLabelText("Show password"));
  expect(screen.getByLabelText("Password")).toHaveProp("secureTextEntry", false);
  expect(screen.getByLabelText("Hide password")).toBeOnTheScreen();
});

it("shows Google signup without exposing Apple signup", () => {
  render(<SignUpScreen />);
  expect(screen.getByText("Continue with Google")).toBeOnTheScreen();
  expect(screen.queryByText("Apple")).not.toBeOnTheScreen();
});

// The notice is not enough on its own: the user's next move from here is the
// login screen, and making them find it in the page's third button was how a
// known address turned into a dead end.
it("offers a route to login when the email already exists", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({
    error: "That email is already registered. Try logging in instead.",
  });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  agree();
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Log in instead")).toBeOnTheScreen());
  fireEvent.press(screen.getByText("Log in instead"));
  expect(mockPush).toHaveBeenCalledWith("/(auth)/login");
});

// A project with enumeration protection turned off returns the raw GoTrue
// message instead of the sentinel. Same fact, same screen — it must not fall
// through to the generic red error box.
it("recognises the raw 'already registered' message too", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({ error: "User already registered" });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "member@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  agree();
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText("Email already registered")).toBeOnTheScreen());
});

it("shows a failed sign-up rather than pretending an email is on its way", async () => {
  mockSignUpWithEmail.mockResolvedValueOnce({ error: "Network error. Check your connection and try again." });
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  agree();
  fireEvent.press(screen.getByText("Create account"));

  await waitFor(() => expect(screen.getByText(/network error/i)).toBeOnTheScreen());
  expect(screen.queryByText("Confirmation email sent")).not.toBeOnTheScreen();
});

it("won't create an account, by email or Apple/Google, until the Terms are agreed", async () => {
  render(<SignUpScreen />);
  fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
  fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
  fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
  fireEvent.press(screen.getByText("Create account"));
  expect(screen.getByText("Please agree to the Terms of Use to create an account.")).toBeOnTheScreen();
  fireEvent.press(screen.getByText("Continue with Google"));
  await waitFor(() => expect(mockSignUpWithEmail).not.toHaveBeenCalled());
  expect(mockSignInWithOAuth).not.toHaveBeenCalled();

  agree();
  expect(screen.queryByText("Please agree to the Terms of Use to create an account.")).toBeNull();
  fireEvent.press(screen.getByText("Continue with Google"));
  await waitFor(() => expect(mockSignInWithOAuth).toHaveBeenCalled());
});

describe("Send me daily job matches by email (v3, team answer Q2)", () => {
  const fill = () => {
    fireEvent.changeText(screen.getByLabelText("Full name"), "Sahar Kassis");
    fireEvent.changeText(screen.getByLabelText("Email"), "new@b.com");
    fireEvent.changeText(screen.getByLabelText("Password"), "Sup3rSecret");
    agree();
  };

  it("is on by default for a job seeker and passed with the email sign-up", async () => {
    render(<SignUpScreen />);
    expect(screen.getByLabelText("Send me daily job matches by email").props.value).toBe(true);
    fill();
    fireEvent.press(screen.getByText("Create account"));
    await waitFor(() => expect(mockSignUpWithEmail).toHaveBeenCalled());
    expect(mockSignUpWithEmail.mock.calls[0] as unknown[]).toEqual(["new@b.com", "Sup3rSecret", "job_seeker", undefined, "Sahar Kassis", true]);
  });

  it("switched off: the email sign-up says so, and Apple/Google turns it off once signed in", async () => {
    render(<SignUpScreen />);
    fireEvent(screen.getByLabelText("Send me daily job matches by email"), "valueChange", false);
    fill();
    fireEvent.press(screen.getByText("Create account"));
    await waitFor(() => expect(mockSignUpWithEmail).toHaveBeenCalled());
    expect((mockSignUpWithEmail.mock.calls[0] as unknown[])[5]).toBe(false);

    fireEvent.press(screen.getByText("Continue with Google"));
    await waitFor(() => expect(mockTurnOff).toHaveBeenCalledTimes(1));
  });

  it("left on, Apple/Google sign-up changes nothing", async () => {
    render(<SignUpScreen />);
    agree();
    fireEvent.press(screen.getByText("Continue with Google"));
    await waitFor(() => expect(mockSignInWithOAuth).toHaveBeenCalled());
    expect(mockTurnOff).not.toHaveBeenCalled();
  });

  it("isn't shown to employers or recruiters", () => {
    mockParams = { role: "employer" };
    const { unmount } = render(<SignUpScreen />);
    expect(screen.queryByLabelText("Send me daily job matches by email")).toBeNull();
    unmount();
    mockParams = { role: "employer", kind: "individual" };
    render(<SignUpScreen />);
    expect(screen.queryByLabelText("Send me daily job matches by email")).toBeNull();
  });

  it("reads in Arabic", () => {
    render(inArabic(<SignUpScreen />));
    expect(screen.getByText("أرسلوا لي الوظائف المناسبة يومياً عبر البريد")).toBeOnTheScreen();
  });
});
