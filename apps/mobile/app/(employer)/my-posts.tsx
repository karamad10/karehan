import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../../src/theme/useTheme";
import { MyPosts } from "../../src/posts/MyPosts";

export default function EmployerMyPosts() {
  const t = useTheme();
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: t.color.paper }}>
      <MyPosts />
    </SafeAreaView>
  );
}
