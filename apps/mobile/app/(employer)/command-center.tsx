import { useState } from "react";
import { View } from "react-native";
import { Button, FormNotice, Text } from "../../src/ui";
import { TabScreen } from "../../src/ui/TabScreen";
import { useTheme } from "../../src/theme/useTheme";
import { useI18n } from "../../src/i18n/useI18n";
import { CommandCenterGrid } from "../../src/employer/CommandCenterGrid";
import { useCommandCenter } from "../../src/employer/useCommandCenter";

/**
 * Every action in the app, in one grid, arrangeable.
 *
 * Lives on its own screen rather than inside the dashboard's card rail: the
 * full grid is four screens tall, and on a rail every card takes the height of
 * the tallest, so putting it there stretched three one-line cards to match it.
 * The dashboard keeps a normal-sized card that opens this.
 */
export default function CommandCenter() {
  const t = useTheme();
  const i18n = useI18n();
  const state = useCommandCenter();
  const [editing, setEditing] = useState(false);
  const hiddenCount = state.hidden.size;

  return (
    <TabScreen
      title="Command center"
      eyebrow="Every tool in one place"
      headerRight={
        <View style={{ minWidth: 92 }}>
          <Button
            label={editing ? "Done" : "Edit"}
            variant={editing ? "primary" : "secondary"}
            onPress={() => setEditing((on) => !on)}
          />
        </View>
      }
    >
      {editing ? (
        <FormNotice
          tone="info"
          title="Tap a tile to hide or show it"
          message="Hidden tiles stay on this device and change nothing for your teammates. Plans & billing cannot be hidden."
        />
      ) : null}

      <CommandCenterGrid state={state} editing={editing} />

      {editing && hiddenCount > 0 ? (
        <Button label="Show all tiles again" variant="secondary" onPress={state.reset} />
      ) : null}

      {!editing && hiddenCount > 0 ? (
        <Text raw style={{ color: t.color.subtle, fontSize: t.font.size.meta }}>
          {i18n.t("{count} hidden — tap Edit to bring them back.", { count: hiddenCount })}
        </Text>
      ) : null}
    </TabScreen>
  );
}
