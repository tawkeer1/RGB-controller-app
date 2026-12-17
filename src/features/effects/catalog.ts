import { Rgb } from "@/features/ble/protocol";

export type EffectKind = "native" | "custom" | "music";
export type Effect = {
  id: number;
  name: string;
  category: string;
  kind: EffectKind;
  colors: string[];
  description?: string;
  style?: number;
};

const rainbow = ["#ff2a2a", "#ff9a1f", "#ffd21f", "#22e05a", "#1fe0ff", "#2f6bff", "#b53dff"];
const seven = ["Red", "Green", "Blue", "Yellow", "Cyan", "Purple", "White"];
const hex: Record<string, string> = {
  Red: "#ff2a2a",
  Green: "#22e05a",
  Blue: "#2f6bff",
  Yellow: "#ffd21f",
  Cyan: "#1fe0ff",
  Purple: "#b53dff",
  White: "#f4f4f4",
};
const color = (keys: string[]) => keys.map(key => hex[key]);
const pairs = (items: string[]) => items.flatMap((x, i) => items.slice(i + 1).map(y => [x, y]));

/** Exact 0x01–0x8E BanlanX v2 controller catalogue from the desktop application. */
export const nativeEffects: Effect[] = (() => {
  let id = 1;
  const out: Effect[] = [];
  const add = (name: string, category: string, colors = rainbow) =>
    out.push({ id: id++, name, category, kind: "native", colors });
  add("Rainbow", "Rainbow");
  add("Rainbow Meteor", "Rainbow");
  add("Rainbow Stars", "Rainbow");
  add("Rainbow Spin", "Rainbow");
  [["Red", "Yellow"], ["Red", "Purple"], ["Green", "Yellow"], ["Green", "Cyan"], ["Blue", "Purple"], ["Blue", "Cyan"]].forEach(c =>
    add(`${c.join(" ")} Fire`, "Fire", color(c)),
  );
  seven.forEach(c => add(`${c} Comet`, "Comet", ["#000000", ...color([c])]));
  seven.forEach(c => add(`${c} Meteor`, "Meteor", ["#000000", ...color([c]), "#000000"]));
  pairs(seven).forEach(c => add(`${c.join(" ")} Gradual Snake`, "Snake", color(c)));
  seven.forEach(c => add(`${c} Wave`, "Wave", ["#000000", ...color([c]), "#000000"]));
  pairs(seven).forEach(c => add(`${c.join(" ")} Wave`, "Wave", color(c)));
  seven.forEach(c => add(`${c} Stars`, "Stars", ["#000000", ...color([c]), "#000000", ...color([c])]));
  seven.slice(0, 6).forEach(c => add(`${c} Background Stars`, "Stars", color([c, c])));
  seven.forEach(c => add(`${c} White Background Stars`, "Stars", color([c, "White", c])));
  seven.forEach(c => add(`${c} Breath`, "Breath", ["#000000", ...color([c]), "#000000"]));
  seven.forEach(c => add(`${c} Stacking`, "Stacking", ["#000000", ...color([c])]));
  add("Full Color Stack", "Stacking");
  [["Red", "Green"], ["Green", "Blue"], ["Blue", "Yellow"], ["Yellow", "Cyan"], ["Cyan", "Purple"], ["Purple", "White"]].forEach(c =>
    add(`${c.join(" to ")} Stack`, "Stacking", color(c)),
  );
  [["Red", "Blue", "White"], ["Green", "Yellow", "White"], ["Red", "Green", "White"], ["Red", "Yellow"], ["Red", "White"], ["Green", "White"]].forEach(c =>
    add(`${c.join(" ")} Snake`, "Snake", color(c)),
  );
  ["Comet Spin", "Dot Spin", "Segment Spin"].forEach(spin =>
    seven.forEach(c => add(`${c} ${spin}`, "Spin", ["#000000", ...color([c]), "#000000"])),
  );
  add("Gradient", "Rainbow");
  return out;
})();

/** Exact BanlanX v3 controller catalogue from banlanx3.py. */
export const v3NativeEffects: Effect[] = (() => {
  const out: Effect[] = [
    { id: 0x01, name: "Seven Color Gradient", category: "Rainbow", kind: "native", colors: rainbow },
    { id: 0x02, name: "Seven Color Jump", category: "Rainbow", kind: "native", colors: rainbow },
    { id: 0x03, name: "Seven Color Breathe", category: "Breath", kind: "native", colors: rainbow },
    { id: 0x04, name: "Seven Color Strobe", category: "Strobe", kind: "native", colors: rainbow },
  ];
  seven.forEach((c, idx) =>
    out.push({
      id: 0x05 + idx,
      name: `${c} Breath`,
      category: "Breath",
      kind: "native",
      colors: ["#000000", ...color([c]), "#000000"],
    }),
  );
  seven.forEach((c, idx) =>
    out.push({
      id: 0x0c + idx,
      name: `${c} Strobe`,
      category: "Strobe",
      kind: "native",
      colors: ["#000000", ...color([c])],
    }),
  );
  out.push(
    { id: 0x20, name: "Custom Color Breath", category: "Breath", kind: "native", colors: ["#000000", "#7c5cff"] },
    { id: 0x21, name: "Custom Color Strobe", category: "Strobe", kind: "native", colors: ["#000000", "#7c5cff"] },
    { id: 0x64, name: "Custom (app)", category: "Rainbow", kind: "native", colors: rainbow },
  );
  return out;
})();

const themes = [
  "Aurora", "Plasma", "Quantum", "Galaxy", "Electric", "Cyber", "Firefly", "Meteor", "Liquid", "Cosmic",
  "Matrix", "Hypnotic", "Infinity", "Lava", "Starlight", "Prism", "Tidal", "Laser", "Nebula", "Crystal",
];

/** 100 app-rendered effects. `style` chooses a different temporal renderer, not a controller ID. */
export const tawkeerEffects: Effect[] = Array.from({ length: 100 }, (_, index) => ({
  id: 0x100 + index,
  name: `Tawkeer_${index + 1}`,
  category: themes[index % themes.length],
  kind: "custom",
  colors: rainbow,
  description: `${themes[index % themes.length]} motion profile ${Math.floor(index / themes.length) + 1}.`,
  style: index % 20,
}));

const nativeMusicNames = [
  "Full Color Rhythm Spectrum", "Single Color Rhythm Spectrum", "Full Color Rhythm Stars", "Single Color Rhythm Stars",
  "Gradient Energy", "Single Color Energy", "Gradient Pulse", "Single Color Pulse",
  "Full Color Ejection Forward", "Single Color Ejection Forward", "Full Color Ejection Backward", "Single Color Ejection Backward",
  "Full Color VuMeter", "Single Color VuMeter", "Love & Peace", "Christmas", "Heartbeat", "Party",
];
export const nativeMusicEffects: Effect[] = nativeMusicNames.map((name, index) => ({
  id: 0xc9 + index,
  name,
  category: "Controller music",
  kind: "music",
  colors: rainbow,
}));

export const v3MusicEffects: Effect[] = [
  { id: 0x65, name: "Music Breathe", category: "Controller music", kind: "music", colors: rainbow },
  { id: 0x66, name: "Music Jump", category: "Controller music", kind: "music", colors: rainbow },
  { id: 0x67, name: "Monochrome Music Breathe", category: "Controller music", kind: "music", colors: ["#000000", "#7c5cff"] },
];

const mobileMusicNames = [
  "Bass Reactor", "Frequency Spectrum", "Neon Equalizer", "Beat Explosion", "Heartbeat Pulse",
  "Vocal Glow", "Deep Bass Waves", "Rhythm Flow", "Sonic Particles", "Frequency Rainbow",
  "Treble Sparks", "Audio Vortex", "Dual Channel Pulse", "Spectral Aurora", "Dynamic Soundscape",
];
export const mobileMusicModes: Effect[] = mobileMusicNames.map((name, index) => ({
  id: 0x200 + index,
  name,
  category: "Phone microphone",
  kind: "music",
  colors: rainbow,
  style: index,
}));

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

const hsv = (h: number, s = 1, v = 1): Rgb => {
  const sat = clamp01(s);
  const val = clamp01(v);
  const c = val * sat;
  const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
  const m = val - c;
  const idx = Math.floor((((h % 1) + 1) % 1) * 6);
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][idx];
  return [
    Math.max(0, Math.min(255, Math.round((r + m) * 255))),
    Math.max(0, Math.min(255, Math.round((g + m) * 255))),
    Math.max(0, Math.min(255, Math.round((b + m) * 255))),
  ];
};

/** Returns the best possible frame for controllers that only accept a whole-strip RGB command. */
export function renderCustom(style: number, seconds: number, energy: number, speed = 5): Rgb {
  const t = seconds * (0.35 + speed * 0.22);
  const e = clamp01(energy);
  const s = style % 20;
  const wave = [
    t * 0.45,
    Math.sin(t),
    Math.cos(t * 1.4),
    Math.sin(t * 1.9 + Math.cos(t * 0.7)),
    Math.abs(Math.sin(t * 1.2)),
    Math.sin(t * 0.8 + e * 3.2),
    Math.cos(t * 1.7 + e * 1.5),
    Math.sin(t * 2.4),
    Math.sin(t + Math.sin(t * 1.3)),
    Math.cos(t * 0.9),
    t * 0.3,
    Math.sin(t * 1.1),
    Math.sin(t * 1.5),
    Math.cos(t * 0.75),
    Math.sin(t * 2.1),
    t * 0.22,
    Math.sin(t * 0.95),
    Math.cos(t * 2.3),
    Math.sin(t * 0.65),
    Math.cos(t * 0.55),
  ][s];
  const hue = (wave * 0.28 + s / 20 + e * 0.18) % 1;
  const pulse = s === 0 || s === 10 || s === 15 ? 0.5 + 0.5 * Math.sin(t * 1.2) : 0.5 + 0.5 * Math.sin(wave * Math.PI);
  const val = clamp01(0.28 + 0.72 * Math.max(pulse * 0.7, e));
  return hsv(hue, 0.75 + 0.25 * e, val);
}
