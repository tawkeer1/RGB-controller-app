import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { FoundDevice, LedBleClient } from "@/features/ble/ble-client";
import { Family, hexToRgb, rgbToHex } from "@/features/ble/protocol";
import {
  Effect,
  mobileMusicModes,
  nativeEffects,
  nativeMusicEffects,
  renderCustom,
  tawkeerEffects,
  v3MusicEffects,
  v3NativeEffects,
} from "@/features/effects/catalog";
import { MicrophoneAnalyser } from "@/features/audio/microphone";
import { EffectCard } from "@/components/effect-card";
import { SliderControl } from "@/components/control";
import { ColorPickerPanel } from "@/components/color-picker";
import { colors } from "@/theme/colors";

type Tab = "devices" | "color" | "effects" | "tawkeer" | "music";

const QUICK_SWATCHES = ["#ff2a2a", "#ff9500", "#ffd21f", "#22e05a", "#1fe0ff", "#2f6bff", "#7c5cff", "#ffffff"];

const client = new LedBleClient();
const microphone = new MicrophoneAnalyser();

export default function Home() {
  const [tab, setTab] = useState<Tab>("devices");
  const [devices, setDevices] = useState<FoundDevice[]>([]);
  const [showAllDevices, setShowAllDevices] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [connected, setConnected] = useState<string | null>(null);
  const [family, setFamily] = useState<Family>("v2");
  const [power, setPower] = useState(true);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [selected, setSelected] = useState<number | null>(null);
  const [brightness, setBrightness] = useState(180);
  const [speed, setSpeed] = useState(5);
  const [length, setLength] = useState(60);
  const [sensitivity, setSensitivity] = useState(10);
  const [hex, setHex] = useState("#7c5cff");
  const [savedColors, setSavedColors] = useState<string[]>(["#ff2a6d", "#00e5ff", "#ffd6a0"]);
  const [music, setMusic] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [notice, setNotice] = useState("Scan for your BanlanX LED controller.");

  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startedAt = useRef(0);
  const activeModeRef = useRef<"none" | "color" | "native" | "custom" | "music">("none");

  const brightnessRef = useRef(brightness);
  brightnessRef.current = brightness;
  const speedRef = useRef(speed);
  speedRef.current = speed;
  const hexRef = useRef(hex);
  hexRef.current = hex;

  const stopAnimation = () => {
    if (timer.current) {
      clearInterval(timer.current);
      timer.current = null;
    }
    microphone.stop();
    client.drop("color");
    setMusic(false);
    setMicLevel(0);
  };

  useEffect(() => {
    const unsubState = client.onState(state => {
      if (state.power !== undefined) setPower(state.power);
      if (state.brightness !== undefined && state.brightness > 0) setBrightness(state.brightness);
      if (state.speed !== undefined && state.speed >= 1 && state.speed <= 10) setSpeed(state.speed);
      if (state.length !== undefined && state.length >= 1 && state.length <= 150) setLength(state.length);
      if (state.effect !== undefined) setSelected(state.effect);
      if (state.rgb) {
        const [r, g, b] = state.rgb;
        if (r + g + b > 0) setHex(rgbToHex(state.rgb));
      }
    });

    const unsubDisconnect = client.onDisconnect(reason => {
      stopAnimation();
      setConnected(null);
      setNotice(reason || "Controller disconnected.");
    });

    return () => {
      unsubState();
      unsubDisconnect();
      if (scanTimer.current) clearTimeout(scanTimer.current);
      client.stopScan();
      stopAnimation();
      client.disconnect().catch(() => undefined);
    };
  }, []);

  const stopScan = () => {
    if (scanTimer.current) {
      clearTimeout(scanTimer.current);
      scanTimer.current = null;
    }
    client.stopScan();
    setScanning(false);
  };

  const startScan = async () => {
    if (scanning) {
      stopScan();
      setNotice("Scan stopped.");
      return;
    }
    stopScan();
    setDevices([]);
    setScanning(true);
    setNotice("Searching nearby Bluetooth devices…");
    try {
      await client.scan(
        device =>
          setDevices(old => {
            const index = old.findIndex(existing => existing.id === device.id);
            const next =
              index < 0
                ? [...old, device]
                : old.map(existing => (existing.id === device.id ? { ...existing, ...device } : existing));
            return next.sort((a, b) => Number(b.compatible) - Number(a.compatible) || (b.rssi ?? -999) - (a.rssi ?? -999));
          }),
        message => {
          setNotice(message);
          stopScan();
        },
      );
      scanTimer.current = setTimeout(() => {
        stopScan();
        setNotice(current =>
          current === "Searching nearby Bluetooth devices…"
            ? "Scan complete. If your strip was not listed, confirm Bluetooth is on and disconnect any other app (like BanlanX)."
            : current,
        );
      }, 10_000);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Bluetooth scan failed.");
      setScanning(false);
    }
  };

  const connect = async (device: FoundDevice) => {
    const label = device.name || device.localName || device.id;
    try {
      stopScan();
      setNotice(`Connecting to ${label}…`);
      await client.connect(device.id, device.family, device.model);
      setFamily(client.family);
      setConnected(label);
      setPower(true);
      setNotice(`Connected to ${label} (${client.family === "v3" ? "BanlanX v3" : "BanlanX v2"}).`);
    } catch (error) {
      setConnected(null);
      setNotice(error instanceof Error ? error.message : "Connection failed.");
    }
  };

  const disconnect = async () => {
    stopAnimation();
    await client.disconnect().catch(() => undefined);
    setConnected(null);
    setNotice("Disconnected.");
  };

  const togglePower = async () => {
    if (!client.connected) {
      setNotice("Connect an LED controller first.");
      return;
    }
    const next = !power;
    setPower(next);
    if (!next) stopAnimation();
    try {
      await client.setPower(next);
      setNotice(next ? "LED strip turned ON." : "LED strip turned OFF.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not toggle power.");
    }
  };

  const switchFamily = (nextFamily: Family) => {
    setFamily(nextFamily);
    client.setFamily(nextFamily);
    setSelected(null);
    setCategory("All");
    setNotice(`Switched protocol to ${nextFamily === "v3" ? "BanlanX v3" : "BanlanX v2"}.`);
  };

  const applyColor = (nextHex: string) => {
    if (!/^#[0-9a-f]{6}$/i.test(nextHex)) return;
    stopAnimation();
    activeModeRef.current = "color";
    setSelected(null);
    setHex(nextHex.toLowerCase());
    if (!client.connected) {
      setNotice(`Selected ${nextHex.toUpperCase()} — connect a controller to apply.`);
      return;
    }
    client
      .setColor(hexToRgb(nextHex), brightnessRef.current)
      .then(() => setNotice(`Color ${nextHex.toUpperCase()} applied.`))
      .catch(error => setNotice(error instanceof Error ? error.message : "Could not send color."));
  };

  const applyEffect = async (effect: Effect) => {
    try {
      stopAnimation();
      setSelected(effect.id);
      if (effect.kind === "native" || (effect.kind === "music" && effect.id < 0x200)) {
        activeModeRef.current = "native";
        if (effect.kind === "music") {
          client.ensureControllerMic(sensitivity);
        }
        await client.setEffect(effect.id);
        await client.setBrightness(brightnessRef.current);
        await client.setSpeed(speedRef.current);
        if (client.family === "v2") await client.setLength(length);
        setPower(true);
        setNotice(`${effect.name} is active on the controller.`);
        return;
      }
      if (!client.connected) {
        throw new Error("Connect an LED controller first.");
      }
      activeModeRef.current = "custom";
      setPower(true);
      client.ensureSolidMode();
      startedAt.current = Date.now();
      const sendFrame = () => {
        if (!client.connected) {
          stopAnimation();
          return;
        }
        client
          .setColor(
            renderCustom(effect.style ?? 0, (Date.now() - startedAt.current) / 1000, 0.35, speedRef.current),
            brightnessRef.current,
          )
          .catch(() => undefined);
      };
      sendFrame();
      timer.current = setInterval(sendFrame, 80);
      setNotice(`${effect.name} is streaming as a whole-strip animation.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not start effect.");
    }
  };

  const startMusic = async (mode: Effect) => {
    try {
      stopAnimation();
      setSelected(mode.id);
      if (!client.connected) {
        throw new Error("Connect an LED controller first.");
      }
      activeModeRef.current = "music";
      setPower(true);
      client.ensureSolidMode();
      microphone.setSensitivity(sensitivity);
      startedAt.current = Date.now();
      await microphone.start(frame => {
        if (!client.connected) {
          stopAnimation();
          return;
        }
        setMicLevel(frame.level);
        const energy =
          mode.style === 0 ? frame.bass : mode.style === 10 ? frame.treble : mode.style === 5 ? frame.mid : frame.level;
        const levelScaled = Math.max(8, Math.round(brightnessRef.current * (0.15 + 0.85 * frame.level)));
        client
          .setColor(
            renderCustom(
              mode.style ?? 0,
              (Date.now() - startedAt.current) / 1000,
              energy + (frame.beat ? 0.3 : 0),
              speedRef.current,
            ),
            levelScaled,
          )
          .catch(() => undefined);
      });
      setMusic(true);
      setNotice(`${mode.name} is listening to the phone microphone.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not start microphone mode.");
    }
  };

  const updateBrightness = (value: number) => {
    setBrightness(value);
    brightnessRef.current = value;
    if (!client.connected) return;
    if (activeModeRef.current === "color") {
      client.setColor(hexToRgb(hexRef.current), value).catch(() => undefined);
    } else if (activeModeRef.current !== "custom" && activeModeRef.current !== "music") {
      client.setBrightness(value).catch(() => undefined);
    }
  };

  const updateSpeed = (value: number) => {
    setSpeed(value);
    speedRef.current = value;
    if (client.connected && activeModeRef.current !== "custom" && activeModeRef.current !== "music") {
      client.setSpeed(value).catch(() => undefined);
    }
  };

  const updateLength = (value: number) => {
    setLength(value);
    if (client.connected && client.family === "v2") {
      client.setLength(value).catch(() => undefined);
    }
  };

  const updateSensitivity = (value: number) => {
    setSensitivity(value);
    microphone.setSensitivity(value);
    if (client.connected && activeModeRef.current === "native") {
      client.setSensitivity(value).catch(() => undefined);
    }
  };

  const saveColor = (value: string) => {
    const clean = value.toLowerCase();
    setSavedColors(old => (old.includes(clean) ? old : [clean, ...old].slice(0, 16)));
  };

  const removeSavedColor = (value: string) => {
    const clean = value.toLowerCase();
    setSavedColors(old => old.filter(c => c !== clean));
  };

  const controllerEffects = family === "v3" ? v3NativeEffects : nativeEffects;
  const controllerMusic = family === "v3" ? v3MusicEffects : nativeMusicEffects;

  const allEffects = useMemo(() => {
    if (tab === "tawkeer") return tawkeerEffects;
    if (tab === "music") return [...controllerMusic, ...mobileMusicModes];
    return controllerEffects;
  }, [tab, controllerEffects, controllerMusic]);

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(allEffects.map(effect => effect.category)))],
    [allEffects],
  );

  const filtered = useMemo(
    () =>
      allEffects.filter(
        effect =>
          (category === "All" || effect.category === category) &&
          effect.name.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [allEffects, category, query],
  );

  const selectedEffect = useMemo(
    () =>
      [...controllerEffects, ...tawkeerEffects, ...controllerMusic, ...mobileMusicModes].find(e => e.id === selected) ??
      null,
    [selected, controllerEffects, controllerMusic],
  );

  const visibleDevices = useMemo(
    () => (showAllDevices ? devices : devices.filter(d => d.compatible)),
    [devices, showAllDevices],
  );
  const hiddenDeviceCount = devices.length - devices.filter(d => d.compatible).length;

  return (
    <View style={styles.page}>
      <View style={styles.hero}>
        <View style={styles.heroLeft}>
          <Text style={styles.title}>LED Controller</Text>
          <Text numberOfLines={1} style={[styles.subtitle, !connected && styles.subtitleOff]}>
            {connected ? `● ${connected} (${family.toUpperCase()})` : "○ Not connected"}
          </Text>
        </View>
        <Pressable
          onPress={togglePower}
          style={[styles.powerBtn, power && connected ? styles.powerOn : styles.powerOff]}
        >
          <Text style={styles.powerText}>{power ? "ON" : "OFF"}</Text>
        </Pressable>
      </View>

      <View style={styles.tabs}>
        {(["devices", "color", "effects", "tawkeer", "music"] as Tab[]).map(item => (
          <Pressable
            key={item}
            onPress={() => {
              setTab(item);
              setCategory("All");
            }}
            style={[styles.tab, tab === item && styles.tabOn]}
          >
            <Text numberOfLines={1} style={[styles.tabText, tab === item && styles.tabTextOn]}>
              {item === "tawkeer" ? "Custom" : item[0].toUpperCase() + item.slice(1)}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text selectable numberOfLines={2} style={styles.notice}>
        {notice}
      </Text>

      {tab === "devices" ? (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
          {connected && (
            <View style={styles.connectedCard}>
              <View style={styles.connectedTop}>
                <View style={styles.connectedInfo}>
                  <Text style={styles.connectedTitle}>Connected: {connected}</Text>
                  <Text style={styles.muted}>Protocol: {family === "v3" ? "BanlanX v3" : "BanlanX v2"}</Text>
                </View>
                <Pressable onPress={disconnect} style={styles.disconnectBtn}>
                  <Text style={styles.disconnectText}>Disconnect</Text>
                </Pressable>
              </View>
              <View style={styles.protocolRow}>
                <Text style={styles.muted}>Controller family:</Text>
                <View style={styles.protocolSwitch}>
                  {(["v2", "v3"] as Family[]).map(f => (
                    <Pressable
                      key={f}
                      onPress={() => switchFamily(f)}
                      style={[styles.protocolChip, family === f && styles.protocolChipOn]}
                    >
                      <Text style={[styles.protocolChipText, family === f && styles.protocolChipTextOn]}>
                        {f.toUpperCase()}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            </View>
          )}

          <Pressable onPress={startScan} style={[styles.primary, scanning && styles.primaryScanning]}>
            <Text style={styles.primaryText}>{scanning ? "Stop scanning" : "Scan for controllers"}</Text>
          </Pressable>

          {scanning && <ActivityIndicator color={colors.cyan} />}

          <View style={styles.showAllRow}>
            <Text style={styles.showAllLabel}>
              Show all BLE devices{hiddenDeviceCount > 0 ? ` (+${hiddenDeviceCount} other)` : ""}
            </Text>
            <Switch
              value={showAllDevices}
              onValueChange={setShowAllDevices}
              trackColor={{ false: colors.surface2, true: colors.accent }}
              thumbColor="#ffffff"
            />
          </View>

          {visibleDevices.length === 0 && !scanning && devices.length > 0 && (
            <Text style={styles.emptyCard}>
              No BanlanX controller matched automatically. Turn on “Show all BLE devices” above if your strip uses a
              custom Bluetooth name.
            </Text>
          )}

          {visibleDevices.map(device => {
            const label = device.name || device.localName || "Unknown BLE device";
            return (
              <Pressable key={device.id} onPress={() => connect(device)} style={styles.device}>
                <View style={styles.deviceInfo}>
                  <View style={styles.deviceHeader}>
                    <Text numberOfLines={1} style={styles.deviceName}>
                      {label}
                    </Text>
                    {device.compatible && (
                      <View style={styles.compatBadge}>
                        <Text style={styles.compatBadgeText}>{device.model ?? `BanlanX ${device.family}`}</Text>
                      </View>
                    )}
                  </View>
                  <Text selectable style={styles.deviceId}>
                    {device.id}
                    {device.rssi != null ? `  ·  ${device.rssi} dBm` : ""}
                  </Text>
                </View>
                <Text style={styles.connect}>Connect</Text>
              </Pressable>
            );
          })}

          <View style={styles.card}>
            <View style={styles.quickColorHeader}>
              <Text style={styles.cardTitle}>Quick color</Text>
              <Pressable onPress={() => setTab("color")} style={styles.openPickerBtn}>
                <Text style={styles.openPickerText}>Full Color Picker →</Text>
              </Pressable>
            </View>
            <View style={styles.quickSwatches}>
              {QUICK_SWATCHES.map(c => (
                <Pressable
                  key={c}
                  onPress={() => applyColor(c)}
                  style={[styles.quickDot, { backgroundColor: c }, hex.toLowerCase() === c && styles.quickDotOn]}
                />
              ))}
            </View>
            <Text style={styles.muted}>
              Use the Color tab for Hue, Saturation, Brightness sliders, Hex input, and saved swatches.
            </Text>
          </View>
        </ScrollView>
      ) : tab === "color" ? (
        <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={styles.content}>
          <ColorPickerPanel
            hex={hex}
            brightness={brightness}
            savedColors={savedColors}
            onChangeColor={applyColor}
            onChangeBrightness={updateBrightness}
            onSaveColor={saveColor}
            onRemoveSavedColor={removeSavedColor}
          />
        </ScrollView>
      ) : (
        <View style={styles.effectsContainer}>
          <View style={styles.controls}>
            <SliderControl
              compact
              label="Brightness"
              value={brightness}
              min={1}
              max={255}
              formatValue={v => `${Math.round((v / 255) * 100)}%`}
              accentColor={colors.cyan}
              onChange={updateBrightness}
            />
            <SliderControl
              compact
              label="Speed"
              value={speed}
              min={1}
              max={10}
              formatValue={v => `${v} / 10`}
              accentColor={colors.accent}
              onChange={updateSpeed}
            />
            {tab === "effects" && family === "v2" && (
              <SliderControl
                compact
                label="Effect length"
                value={length}
                min={1}
                max={150}
                formatValue={v => `${v} px`}
                accentColor="#60a5fa"
                onChange={updateLength}
              />
            )}
            {tab === "music" && (
              <SliderControl
                compact
                label="Sensitivity"
                value={sensitivity}
                min={1}
                max={family === "v3" ? 15 : 16}
                formatValue={v => `${v}`}
                accentColor="#34d399"
                onChange={updateSensitivity}
              />
            )}
          </View>

          {selectedEffect && (
            <View style={styles.activeBar}>
              <View style={styles.activeDot} />
              <Text numberOfLines={1} style={styles.activeBarText}>
                Active: <Text style={styles.activeBarName}>{selectedEffect.name}</Text> ({selectedEffect.category})
              </Text>
            </View>
          )}

          {tab === "music" && (
            <View style={styles.musicHeaderRow}>
              {music ? (
                <View style={styles.micMeterWrap}>
                  <Text style={styles.micMeterLabel}>Mic</Text>
                  <View style={styles.micMeterTrack}>
                    <View style={[styles.micMeterFill, { width: `${Math.round(micLevel * 100)}%` }]} />
                  </View>
                  <Pressable onPress={stopAnimation} style={styles.stopMicBtn}>
                    <Text style={styles.stopMicText}>Stop</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  onPress={() =>
                    Alert.alert(
                      "Music modes",
                      "Tap any Phone microphone card to react using your phone's mic, or Controller music to use the strip's built-in mic.",
                    )
                  }
                  style={[styles.primary, styles.musicBtn]}
                >
                  <Text style={styles.primaryText}>Tap a card below to start music mode</Text>
                </Pressable>
              )}
            </View>
          )}

          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Search effects…"
            placeholderTextColor={colors.muted}
            style={styles.search}
          />

          <View style={styles.filterBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterScroll}
              contentContainerStyle={styles.filters}
            >
              {categories.map(item => {
                const active = category === item;
                return (
                  <Pressable
                    key={item}
                    onPress={() => setCategory(item)}
                    style={[styles.filter, active && styles.filterOn]}
                  >
                    <Text numberOfLines={1} style={[styles.filterText, active && styles.filterTextOn]}>
                      {item}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <FlatList
            style={styles.flatList}
            contentInsetAdjustmentBehavior="automatic"
            data={filtered}
            extraData={selected}
            keyExtractor={item => String(item.id)}
            numColumns={2}
            columnWrapperStyle={styles.grid}
            contentContainerStyle={styles.list}
            renderItem={({ item }) => (
              <EffectCard
                effect={item}
                selected={selected === item.id}
                onPress={() => (item.kind === "music" && item.id >= 0x200 ? startMusic(item) : applyEffect(item))}
              />
            )}
            ListEmptyComponent={<Text style={styles.empty}>No effects match that search.</Text>}
          />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  hero: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroLeft: { flex: 1 },
  title: { color: colors.text, fontSize: 26, fontWeight: "800" },
  subtitle: { color: colors.cyan, marginTop: 2, fontSize: 12.5, fontWeight: "600" },
  subtitleOff: { color: colors.muted },
  powerBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1.5,
  },
  powerOn: { backgroundColor: "#14353d", borderColor: colors.cyan },
  powerOff: { backgroundColor: colors.surface, borderColor: colors.border },
  powerText: { color: colors.text, fontWeight: "800", fontSize: 12.5 },
  tabs: { flexDirection: "row", paddingHorizontal: 12, gap: 4 },
  tab: { flex: 1, paddingVertical: 9, alignItems: "center", justifyContent: "center", borderRadius: 12 },
  tabOn: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  tabText: { color: colors.muted, fontWeight: "700", fontSize: 12, includeFontPadding: false },
  tabTextOn: { color: colors.text },
  notice: { color: colors.muted, paddingHorizontal: 18, paddingVertical: 8, fontSize: 12 },
  content: { padding: 16, paddingBottom: 48, gap: 12 },
  connectedCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.cyan,
  },
  connectedTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  connectedInfo: { flex: 1, gap: 2 },
  connectedTitle: { color: colors.text, fontWeight: "800", fontSize: 15 },
  disconnectBtn: {
    backgroundColor: "#331725",
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  disconnectText: { color: colors.danger, fontWeight: "800", fontSize: 12 },
  protocolRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  protocolSwitch: { flexDirection: "row", gap: 6 },
  protocolChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  protocolChipOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  protocolChipText: { color: colors.muted, fontWeight: "700", fontSize: 12 },
  protocolChipTextOn: { color: "#ffffff" },
  primary: {
    backgroundColor: colors.accent,
    padding: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  primaryScanning: { backgroundColor: "#5b4199" },
  musicHeaderRow: { marginHorizontal: 16, marginBottom: 8 },
  musicBtn: { paddingVertical: 11 },
  micMeterWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: colors.cyan,
  },
  micMeterLabel: { color: colors.cyan, fontWeight: "800", fontSize: 12 },
  micMeterTrack: {
    flex: 1,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surface2,
    overflow: "hidden",
  },
  micMeterFill: { height: "100%", backgroundColor: "#34d399", borderRadius: 5 },
  stopMicBtn: {
    backgroundColor: "#331725",
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  stopMicText: { color: colors.danger, fontWeight: "800", fontSize: 12 },
  primaryText: { color: "white", fontWeight: "800" },
  showAllRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  showAllLabel: { color: colors.muted, fontSize: 13, fontWeight: "600" },
  emptyCard: {
    color: colors.muted,
    backgroundColor: colors.surface,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    fontSize: 12.5,
    lineHeight: 18,
  },
  device: {
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
  },
  deviceInfo: { flex: 1 },
  deviceHeader: { flexDirection: "row", alignItems: "center", gap: 8 },
  deviceName: { color: colors.text, fontWeight: "700", fontSize: 14, flexShrink: 1 },
  compatBadge: {
    backgroundColor: "#173244",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: colors.cyan,
  },
  compatBadgeText: { color: colors.cyan, fontSize: 10.5, fontWeight: "800" },
  deviceId: { color: colors.muted, fontSize: 11, marginTop: 4 },
  connect: { color: colors.cyan, fontWeight: "800", fontSize: 13 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  quickColorHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  cardTitle: { color: colors.text, fontWeight: "800", fontSize: 16 },
  openPickerBtn: {
    backgroundColor: colors.surface2,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  openPickerText: { color: colors.cyan, fontSize: 12, fontWeight: "700" },
  quickSwatches: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  quickDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: "transparent" },
  quickDotOn: { borderColor: "#ffffff", transform: [{ scale: 1.12 }] },
  muted: { color: colors.muted, fontSize: 12, lineHeight: 17 },
  effectsContainer: { flex: 1 },
  controls: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: colors.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: colors.border,
  },
  activeBar: {
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "#16243b",
    borderWidth: 1,
    borderColor: "rgba(62,219,255,0.4)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  activeDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cyan },
  activeBarText: { color: colors.muted, fontSize: 12, flex: 1 },
  activeBarName: { color: colors.text, fontWeight: "800" },
  search: {
    marginHorizontal: 16,
    marginBottom: 6,
    backgroundColor: colors.surface,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterBar: { flexShrink: 0, flexGrow: 0 },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filters: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
    alignItems: "center",
  },
  filter: {
    minHeight: 36,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: "center",
    alignItems: "center",
  },
  filterOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  filterText: {
    color: colors.muted,
    fontSize: 12.5,
    fontWeight: "700",
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  filterTextOn: { color: "#ffffff" },
  flatList: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 110 },
  grid: { justifyContent: "space-between", marginBottom: 10 },
  empty: { color: colors.muted, textAlign: "center", marginTop: 30 },
});
