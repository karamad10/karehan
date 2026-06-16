import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { Button } from "./Button";
import { Icon } from "./Icon";
import { Text } from "./Text";

/** Centered failure placeholder with a retry action, sibling to EmptyState. */
export function ErrorState({
  title = "Something went wrong",
  body = "We couldn't load this right now. Please try again.",
  onRetry,
}: {
  title?: string;
  body?: string;
  onRetry?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={{ alignItems: "center", gap: t.spacing.sm, paddingVertical: t.spacing.xl }}>
      <View
        style={{
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: t.color.dangerTint,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icon name="close" size={24} color={t.color.danger} />
      </View>
      <Text style={{ fontFamily: t.font.family.uiBold, fontSize: t.font.size.title, textAlign: "center" }}>
        {title}
      </Text>
      <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, textAlign: "center", maxWidth: 280 }}>
        {body}
      </Text>
      {onRetry ? (
        <View style={{ marginTop: t.spacing.xs }}>
          <Button label="Try again" icon="withdraw" variant="secondary" size="sm" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}
