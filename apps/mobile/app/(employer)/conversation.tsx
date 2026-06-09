import { useLocalSearchParams } from "expo-router";
import { Conversation } from "../../src/messaging/Conversation";

export default function EmployerConversation() {
  const { applicationId, peerName } = useLocalSearchParams<{ applicationId: string; peerName?: string }>();
  return <Conversation applicationId={applicationId} peerName={peerName} />;
}
