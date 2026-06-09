import { render, screen, fireEvent, act } from "@testing-library/react-native";
import { Conversation } from "../Conversation";

const mockSend = jest.fn().mockResolvedValue({});
jest.mock("../useConversation", () => ({
  useConversation: () => ({
    messages: [
      { id: "1", application_id: "a", sender_id: "peer", body: "Hello there", read_at: null, created_at: "2026-06-09T10:00:00Z" },
    ],
    isLoading: false,
    uid: "me",
    send: mockSend,
  }),
}));

it("renders messages and sends a draft", async () => {
  render(<Conversation applicationId="a" peerName="Acme Corp" />);
  expect(screen.getByText("Hello there")).toBeTruthy();
  expect(screen.getByText("Acme Corp")).toBeTruthy();

  fireEvent.changeText(screen.getByPlaceholderText("Message…"), "Hi back");
  await act(async () => {
    fireEvent.press(screen.getByLabelText("Send"));
  });
  expect(mockSend).toHaveBeenCalledWith("Hi back");
});
