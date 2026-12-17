import { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SliderControl } from "@/components/control";
import { hexToRgb, hsvToRgb, normalizeHex, rgbToHex, rgbToHsv } from "@/features/ble/protocol";
import { colors } from "@/theme/colors";

const PRESET_COLORS = [
  "#ff0000",
  "#ff4d00",
  "#ff9500",
  "#ffd21f",
  "#9dff00",
  "#22e05a",
  "#00d4aa",
  "#1fe0ff",
  "#007aff",
  "#2f6bff",
  "#6e44ff",
  "#b53dff",
  "#ff2d95",
  "#ff4f6d",
  "#ffd6a0",
  "#fff1dc",
  "#ffffff",
  "#cfe3ff",
];

const HUE_STOPS = Array.from({ length: 36 }, (_, i) => rgbToHex(hsvToRgb(i * 10, 1, 1)));

type ColorPickerPanelProps = {
  hex: string;
  brightness: number;
  savedColors: string[];
  onChangeColor: (hex: string) => void;
  onChangeBrightness: (brightness: number) => void;
  onSaveColor: (hex: string) => void;
  onRemoveSavedColor: (hex: string) => void;
};

export function ColorPickerPanel({
  hex,
  brightness,
  savedColors,
  onChangeColor,
  onChangeBrightness,
  onSaveColor,
  onRemoveSavedColor,
}: ColorPickerPanelProps) {
  const initialHsv = useMemo(() => rgbToHsv(hexToRgb(hex)), []);
  const [hue, setHue] = useState(initialHsv.h);
  const [sat, setSat] = useState(Math.round(initialHsv.s * 100));
  const [hexInput, setHexInput] = useState(hex.toUpperCase());

  useEffect(() => {
    setHexInput(hex.toUpperCase());
    const parsed = rgbToHsv(hexToRgb(hex));
    // Preserve current hue when picking white/grey so the hue slider doesn't jump to red (0°).
    if (parsed.s > 0.02) {
      setHue(Math.round(parsed.h));
    }
    setSat(Math.round(parsed.s * 100));
  }, [hex]);

  const pureHueHex = useMemo(() => rgbToHex(hsvToRgb(hue, 1, 1)), [hue]);
  const satStops = useMemo(
    () => Array.from({ length: 24 }, (_, i) => rgbToHex(hsvToRgb(hue, i / 23, 1))),
    [hue],
  );
  const rgb = useMemo(() => hexToRgb(hex), [hex]);

  const updateFromHsv = (nextHue: number, nextSat: number) => {
    const nextHex = rgbToHex(hsvToRgb(nextHue, nextSat / 100, 1));
    setHue(nextHue);
    setSat(nextSat);
    setHexInput(nextHex.toUpperCase());
    onChangeColor(nextHex);
  };

  const applyHexInput = () => {
    const normalized = normalizeHex(hexInput);
    if (normalized) {
      onChangeColor(normalized);
    } else {
      setHexInput(hex.toUpperCase());
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.previewRow}>
          <View style={[styles.swatchLarge, { backgroundColor: hex }]} />
          <View style={styles.previewMeta}>
            <Text style={styles.sectionLabel}>Selected color</Text>
            <Text style={styles.rgbText}>
              R {rgb[0]} · G {rgb[1]} · B {rgb[2]}
            </Text>
            <View style={styles.hexRow}>
              <TextInput
                value={hexInput}
                onChangeText={text => {
                  setHexInput(text.toUpperCase());
                  const valid = normalizeHex(text);
                  if (valid && text.trim().replace(/^#/, "").length === 6) {
                    onChangeColor(valid);
                  }
                }}
                onSubmitEditing={applyHexInput}
                onBlur={applyHexInput}
                maxLength={7}
                autoCapitalize="characters"
                autoCorrect={false}
                placeholder="#7C5CFF"
                placeholderTextColor={colors.muted}
                style={styles.hexInput}
              />
              <Pressable onPress={applyHexInput} style={styles.applyBtn}>
                <Text style={styles.applyBtnText}>Apply</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <SliderControl
          label="Hue"
          value={Math.round(hue)}
          min={0}
          max={360}
          formatValue={v => `${v}°`}
          accentColor={pureHueHex}
          thumbColor={pureHueHex}
          onChange={v => updateFromHsv(v, sat)}
          trackBackground={
            <>
              {HUE_STOPS.map((stop, idx) => (
                <View key={idx} style={{ flex: 1, backgroundColor: stop }} />
              ))}
            </>
          }
        />

        <SliderControl
          label="Saturation"
          value={sat}
          min={0}
          max={100}
          formatValue={v => `${v}%`}
          accentColor={hex}
          thumbColor={hex}
          onChange={v => updateFromHsv(hue, v)}
          trackBackground={
            <>
              {satStops.map((stop, idx) => (
                <View key={idx} style={{ flex: 1, backgroundColor: stop }} />
              ))}
            </>
          }
        />

        <SliderControl
          label="Brightness"
          value={brightness}
          min={1}
          max={255}
          formatValue={v => `${Math.round((v / 255) * 100)}%`}
          accentColor={colors.cyan}
          thumbColor="#ffffff"
          onChange={onChangeBrightness}
        />
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Presets</Text>
          <Text style={styles.hint}>Tap any swatch to apply</Text>
        </View>
        <View style={styles.palette}>
          {PRESET_COLORS.map(color => {
            const active = hex.toLowerCase() === color.toLowerCase();
            return (
              <Pressable
                key={color}
                onPress={() => onChangeColor(color)}
                accessibilityLabel={`Select ${color}`}
                style={[styles.paletteColor, { backgroundColor: color }, active && styles.paletteSelected]}
              />
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle}>Saved colors</Text>
          <Pressable onPress={() => onSaveColor(hex)} style={styles.saveBtn}>
            <Text style={styles.saveBtnText}>＋ Save current</Text>
          </Pressable>
        </View>
        {savedColors.length === 0 ? (
          <Text style={styles.hint}>Tap “Save current” to pin favorite shades. Long-press to remove.</Text>
        ) : (
          <View style={styles.palette}>
            {savedColors.map(color => {
              const active = hex.toLowerCase() === color.toLowerCase();
              return (
                <Pressable
                  key={color}
                  onPress={() => onChangeColor(color)}
                  onLongPress={() => onRemoveSavedColor(color)}
                  style={[styles.paletteColor, { backgroundColor: color }, active && styles.paletteSelected]}
                />
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  previewRow: { flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 6 },
  swatchLarge: {
    width: 66,
    height: 66,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  previewMeta: { flex: 1, gap: 4 },
  sectionLabel: { color: colors.text, fontWeight: "800", fontSize: 16 },
  rgbText: { color: colors.muted, fontSize: 12, fontVariant: ["tabular-nums"] },
  hexRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  hexInput: {
    flex: 1,
    backgroundColor: colors.surface2,
    color: colors.text,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  applyBtn: {
    backgroundColor: colors.cyan,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    justifyContent: "center",
    alignItems: "center",
  },
  applyBtnText: { color: colors.bg, fontWeight: "800", fontSize: 13 },
  cardHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { color: colors.text, fontWeight: "800", fontSize: 16 },
  hint: { color: colors.muted, fontSize: 12 },
  palette: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  paletteColor: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.16)",
  },
  paletteSelected: {
    borderColor: "#ffffff",
    borderWidth: 3,
    transform: [{ scale: 1.12 }],
  },
  saveBtn: {
    backgroundColor: colors.surface2,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  saveBtnText: { color: colors.cyan, fontSize: 12, fontWeight: "700" },
});
