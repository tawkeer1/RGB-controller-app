import { Pressable, StyleSheet, Text, View } from "react-native";
import { Effect } from "@/features/effects/catalog";
import { colors } from "@/theme/colors";

export function EffectCard({ effect, selected, onPress }: { effect: Effect; selected: boolean; onPress(): void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected }}
      style={[styles.card, selected && styles.selected]}
    >
      <View style={[styles.swatches, selected && styles.swatchesSelected]}>
        {effect.colors.slice(0, 7).map((color, index) => (
          <View key={`${color}-${index}`} style={[styles.swatch, { backgroundColor: color }]} />
        ))}
      </View>
      <Text numberOfLines={2} style={[styles.name, selected && styles.selectedName]}>
        {effect.name}
      </Text>
      <View style={styles.footer}>
        <Text numberOfLines={1} style={[styles.category, selected && styles.selectedCategory]}>
          {effect.category}
        </Text>
        {selected && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>✓ Active</Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    maxWidth: "48.5%",
    backgroundColor: colors.surface,
    padding: 11,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    gap: 7,
    minHeight: 88,
    justifyContent: "space-between",
  },
  selected: {
    borderWidth: 2.5,
    borderColor: colors.cyan,
    backgroundColor: "#21264b",
    shadowColor: colors.cyan,
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 6,
  },
  swatches: {
    flexDirection: "row",
    height: 11,
    borderRadius: 6,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },
  swatchesSelected: {
    borderColor: "rgba(62,219,255,0.5)",
  },
  swatch: { flex: 1 },
  name: { color: colors.text, fontSize: 13.5, fontWeight: "700", lineHeight: 18 },
  selectedName: { color: "#ffffff", fontWeight: "800" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 6 },
  category: { color: colors.muted, fontSize: 11, flexShrink: 1 },
  selectedCategory: { color: "#cbd5ff" },
  badge: {
    backgroundColor: colors.cyan,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  badgeText: { color: colors.bg, fontSize: 10, fontWeight: "900" },
});
