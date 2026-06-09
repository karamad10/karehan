import { useLocalSearchParams } from "expo-router";
import { Conversation } from "../../src/messaging/Conversation";

export default function SeekerConversation() {
  const { applicationId, peerName } = useLocalSearchParams<{ applicationId: string; peerName?: string }>();
  return <Conversation applicationId={applicationId} peerName={peerName} />;
}
