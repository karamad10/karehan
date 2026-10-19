import { useState } from "react";
import { Modal, Pressable, View } from "react-native";
import { useRouter } from "expo-router";
import {
  PREMIUM_MODULES, premiumModuleLabel, premiumModuleDescription,
  isPremiumModuleUnlocked, type PremiumModule, type Plan,
} from "@talentsouq/shared";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import { Button, Icon, SectionCard, Text } from "../ui";
import { inAppPurchases } from "../billing/purchases";

const MODULE_ICON = {
  executive_search: "premium",
  emiratization_hub: "verified",
  salary_benchmarking: "chart",
} as const;

/**
 * Premium Modules (spec: "Premium Modules — future revenue streams").
 *
 * Rendered locked with a padlock for tiers that don't include the module;
 * tapping opens an upsell sheet rather than the feature. Entitlement is read
 * through `isPremiumModuleUnlocked` so packaging changes never require touching
 * this component.
 */
export function PremiumModules({ plan }: { plan: Plan }) {
  const t = useTheme();
  const i18n = useI18n();
  const [upsell, setUpsell] = useState<PremiumModule | null>(null);

  return (
    <>
      <SectionCard label="Premium modules" icon="premium">
        <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginBottom: t.spacing.sm }}>
          Advanced hiring services available on higher packages.
        </Text>
        <View style={{ gap: t.spacing.sm }}>
          {PREMIUM_MODULES.map((m) => {
            const unlocked = isPremiumModuleUnlocked(m, plan);
            return (
              <Pressable
                key={m}
                accessibilityRole="button"
                accessibilityLabel={`${i18n.t(premiumModuleLabel(m))}${unlocked ? "" : ` — ${i18n.t("locked")}`}`}
                onPress={() => setUpsell(m)}
                style={({ pressed }) => ({
                  flexDirection: i18n.isRTL ? "row-reverse" : "row",
                  alignItems: "center",
                  gap: t.spacing.sm,
                  padding: t.spacing.sm,
                  borderRadius: t.radius.md,
                  backgroundColor: t.color.surface2,
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <View
                  style={{
                    width: 34, height: 34, borderRadius: t.radius.md,
                    backgroundColor: t.color.accentTint,
                    alignItems: "center", justifyContent: "center",
                  }}
                >
                  <Icon name={MODULE_ICON[m]} size={t.icon.sm} color={t.color.accentDeep} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text raw style={{ fontSize: t.font.size.body, fontFamily: t.font.family.uiBold, color: t.color.ink }}>
                    {i18n.t(premiumModuleLabel(m))}
                  </Text>
                  <Text numberOfLines={2} style={{ fontSize: t.font.size.micro, color: t.color.muted }}>
                    {premiumModuleDescription(m)}
                  </Text>
                </View>
                <Icon
                  name={unlocked ? "next" : "lock"}
                  size={t.icon.sm}
                  color={unlocked ? t.color.primary : t.color.muted}
                />
              </Pressable>
            );
          })}
        </View>
      </SectionCard>

      <PremiumUpsellSheet module={upsell} onClose={() => setUpsell(null)} />
    </>
  );
}

function PremiumUpsellSheet({
  module: m,
  onClose,
}: {
  module: PremiumModule | null;
  onClose: () => void;
}) {
  const t = useTheme();
  const i18n = useI18n();
  const router = useRouter();

  return (
    <Modal visible={!!m} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: t.color.paper,
            borderTopLeftRadius: t.radius.lg,
            borderTopRightRadius: t.radius.lg,
            padding: t.spacing.lg,
            gap: t.spacing.sm,
          }}
        >
          {m ? (
            <>
              <View
                style={{
                  width: 44, height: 44, borderRadius: t.radius.lg,
                  backgroundColor: t.color.accentTint,
                  alignItems: "center", justifyContent: "center",
                }}
              >
                <Icon name="lock" size={t.icon.md} color={t.color.accentDeep} />
              </View>
              <Text raw style={{ fontSize: t.font.size.lg, fontFamily: t.font.family.display, color: t.color.ink }}>
                {i18n.t(premiumModuleLabel(m))}
              </Text>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.body }}>
                {premiumModuleDescription(m)}
              </Text>
              <Text style={{ color: t.color.muted, fontSize: t.font.size.meta, marginTop: t.spacing.xs }}>
                {"This module isn't part of your current package. Talk to us about adding it."}
              </Text>
              <View style={{ gap: t.spacing.sm, marginTop: t.spacing.sm }}>
                {inAppPurchases() ? (
                  <Button
                    label="See packages"
                    icon="premium"
                    onPress={() => { onClose(); router.push("/(employer)/billing"); }}
                  />
                ) : null}
                <Button label="Not now" variant="secondary" onPress={onClose} />
              </View>
            </>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
