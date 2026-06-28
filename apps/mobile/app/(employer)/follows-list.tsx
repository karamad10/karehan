import { useLocalSearchParams } from "expo-router";
import { FollowList } from "../../src/profile/FollowList";

export default function EmployerFollowsList() {
  const { id, kind } = useLocalSearchParams<{ id: string; kind: "followers" | "following" }>();
  return <FollowList userId={id} kind={kind === "following" ? "following" : "followers"} base="/(employer)" />;
}
