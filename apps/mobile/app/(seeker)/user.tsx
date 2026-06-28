import { useLocalSearchParams } from "expo-router";
import { PublicProfile } from "../../src/profile/PublicProfile";

export default function SeekerUserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PublicProfile userId={id} base="/(seeker)" />;
}
