import { ReactNode, useEffect, useRef, useState } from "react";
import { LayoutChangeEvent, PanResponder, Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";

type SliderControlProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  suffix?: string;
  formatValue?: (value: number) => string;
  accentColor?: string;
  thumbColor?: string;
  trackBackground?: ReactNode;
  compact?: boolean;
  onChange(value: number): void;
  onComplete?(value: number): void;
};

function snapValue(raw: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, raw));
  const stepped = min + Math.round((clamped - min) / step) * step;
  return Math.max(min, Math.min(max, Math.round(stepped)));
}

export function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  suffix = "",
  formatValue,
  accentColor = colors.accent,
  thumbColor = "#ffffff",
  trackBackground,
  compact = false,
  onChange,
  onComplete,
}: SliderControlProps) {
  const [trackWidth, setTrackWidth] = useState(1);
  const trackWidthRef = useRef(1);
  const trackPageXRef = useRef(0);
  const lastSentRef = useRef(value);
  const propsRef = useRef({ value, min, max, step, onChange, onComplete });
  propsRef.current = { value, min, max, step, onChange, onComplete };

  useEffect(() => {
    lastSentRef.current = value;
  }, [value]);

  const computeFromX = (xOnTrack: number) => {
    const { min: lo, max: hi, step: st } = propsRef.current;
    const width = Math.max(1, trackWidthRef.current);
    const ratio = Math.max(0, Math.min(1, xOnTrack / width));
    return snapValue(lo + ratio * (hi - lo), lo, hi, st);
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: evt => {
        const { locationX, pageX } = evt.nativeEvent;
        trackPageXRef.current = pageX - locationX;
        const next = computeFromX(locationX);
        lastSentRef.current = next;
        if (next !== propsRef.current.value) {
          propsRef.current.onChange(next);
        }
      },
      onPanResponderMove: (evt, gestureState) => {
        const pointerX = gestureState.moveX > 0 ? gestureState.moveX : evt.nativeEvent.pageX;
        const next = computeFromX(pointerX - trackPageXRef.current);
        if (next !== lastSentRef.current) {
          lastSentRef.current = next;
          propsRef.current.onChange(next);
        }
      },
      onPanResponderRelease: () => {
        propsRef.current.onComplete?.(lastSentRef.current);
      },
      onPanResponderTerminate: () => {
        propsRef.current.onComplete?.(lastSentRef.current);
      },
    }),
  ).current;

  const onTrackLayout = (e: LayoutChangeEvent) => {
    const w = Math.max(1, e.nativeEvent.layout.width);
    trackWidthRef.current = w;
    setTrackWidth(w);
  };

  const range = Math.max(1, max - min);
  const ratio = Math.max(0, Math.min(1, (value - min) / range));
  const thumbRadius = 11;
  const thumbLeft = Math.max(0, Math.min(trackWidth - thumbRadius * 2, ratio * (trackWidth - thumbRadius * 2)));
  const display = formatValue ? formatValue(value) : `${value}${suffix}`;

  return (
    <View style={[styles.container, compact && styles.containerCompact]}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.value}>{display}</Text>
      </View>
      <View style={styles.trackTouchArea} onLayout={onTrackLayout} {...panResponder.panHandlers}>
        <View pointerEvents="none" style={styles.trackRail}>
          {trackBackground ? (
            <View style={styles.customTrack}>{trackBackground}</View>
          ) : (
            <View style={[styles.trackFill, { width: `${ratio * 100}%`, backgroundColor: accentColor }]} />
          )}
        </View>
        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbLeft,
              backgroundColor: thumbColor,
              borderColor: accentColor,
            },
          ]}
        />
      </View>
    </View>
  );
}

export function Stepper({
  label,
  value,
  min,
  max,
  onChange,
  suffix = "",
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  suffix?: string;
  onChange(value: number): void;
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.control}>
        <Pressable onPress={() => onChange(Math.max(min, value - 1))} style={styles.button}>
          <Text style={styles.symbol}>−</Text>
        </Pressable>
        <Text style={styles.value}>
          {value}
          {suffix}
        </Text>
        <Pressable onPress={() => onChange(Math.min(max, value + 1))} style={styles.button}>
          <Text style={styles.symbol}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 8 },
  containerCompact: { paddingVertical: 5 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  label: { color: colors.text, fontSize: 14, fontWeight: "600" },
  value: { color: colors.cyan, fontSize: 13, fontWeight: "700", fontVariant: ["tabular-nums"] },
  trackTouchArea: { height: 34, justifyContent: "center" },
  trackRail: {
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surface2,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
  },
  customTrack: { flex: 1, flexDirection: "row" },
  trackFill: { height: "100%", borderRadius: 5 },
  thumb: {
    position: "absolute",
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 3,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.45,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10 },
  control: { flexDirection: "row", alignItems: "center", gap: 10 },
  button: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  symbol: { color: colors.text, fontSize: 20 },
});
