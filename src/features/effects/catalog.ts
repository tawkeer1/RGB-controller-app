import { AudioFrame } from "@/features/audio/microphone";
import { Rgb, rgbToHsv } from "@/features/ble/protocol";

export type EffectKind = "native" | "custom" | "music";
export type Effect = {
  id: number;
  name: string;
  category: string;
  kind: EffectKind;
  colors: string[];
  description?: string;
  style?: number;
  band?: "level" | "bass" | "mid" | "treble";
  singleColor?: boolean;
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

type ExtraCustomDef = { category: string; colors: string[]; description: string };
const extraCustomProfiles: ExtraCustomDef[] = [
  { category: "Cyberpunk", colors: ["#ff007f", "#7c3aed", "#00f0ff"], description: "High-voltage neon magenta and cyan sweep." },
  { category: "Synthwave", colors: ["#ff5e00", "#ff0080", "#4b0082"], description: "Retro sunset horizon pulse." },
  { category: "Solar Flare", colors: ["#ff2a00", "#ff9500", "#ffe066"], description: "Intense solar plasma bursts." },
  { category: "Bioluminescent", colors: ["#00ffd5", "#0088ff", "#003366"], description: "Deep-sea glowing cyan shimmer." },
  { category: "Glacier", colors: ["#e0f7ff", "#7dd3fc", "#0284c7"], description: "Crisp arctic ice breath." },
  { category: "Magma", colors: ["#3a0000", "#cc2900", "#ff7700"], description: "Slow molten ember surge." },
  { category: "Supernova", colors: ["#ffffff", "#ffd21f", "#ff2a6d"], description: "Radiant white-gold star flash." },
  { category: "Emerald Mist", colors: ["#064e3b", "#10b981", "#a7f3d0"], description: "Lush forest aurora drift." },
  { category: "Neon Pulse", colors: ["#ff00ff", "#00ffff", "#ffff00"], description: "Snappy tri-color neon beat." },
  { category: "Hyper Vortex", colors: ["#2f6bff", "#b53dff", "#ff2d55"], description: "Accelerating spiral hue shift." },
  { category: "Sunset Glow", colors: ["#ff512f", "#dd2476", "#ffb347"], description: "Warm golden-hour transition." },
  { category: "Midnight Drift", colors: ["#0f172a", "#312e81", "#6366f1"], description: "Calm deep-indigo night wave." },
  { category: "Prism Wave", colors: rainbow, description: "Silky full-spectrum harmonic wave." },
  { category: "Thunderstorm", colors: ["#1e293b", "#38bdf8", "#f8fafc"], description: "Stormy blue with lightning flashes." },
  { category: "Sakura", colors: ["#ffb7c5", "#ff69b4", "#fff0f5"], description: "Soft cherry-blossom bloom." },
  { category: "Deep Ocean", colors: ["#001f3f", "#0074d9", "#39cccc"], description: "Rolling oceanic tide shimmer." },
  { category: "Inferno", colors: ["#ff0000", "#ff6600", "#ffcc00"], description: "Rapid flickering flame core." },
  { category: "Arctic Aurora", colors: ["#22e05a", "#1fe0ff", "#8b5cf6"], description: "Northern lights ribbon flow." },
  { category: "Ultraviolet", colors: ["#4c1d95", "#8b5cf6", "#ec4899"], description: "Blacklight violet-pink shimmer." },
  { category: "Stardust", colors: ["#f8fafc", "#c084fc", "#38bdf8"], description: "Twinkling celestial sparkle." },
];

/** 120 app-rendered effects: Tawkeer_1–Tawkeer_100 + 20 unique Tawkeer_101–Tawkeer_120 profiles. */
export const tawkeerEffects: Effect[] = [
  ...Array.from({ length: 100 }, (_, index) => ({
    id: 0x100 + index,
    name: `Tawkeer_${index + 1}`,
    category: themes[index % themes.length],
    kind: "custom" as const,
    colors: rainbow,
    description: `${themes[index % themes.length]} motion profile ${Math.floor(index / themes.length) + 1}.`,
    style: index % 20,
  })),
  ...extraCustomProfiles.map((profile, idx) => ({
    id: 0x100 + 100 + idx,
    name: `Tawkeer_${101 + idx}`,
    category: profile.category,
    kind: "custom" as const,
    colors: profile.colors,
    description: profile.description,
    style: 20 + idx,
  })),
];

type MicModeDef = {
  name: string;
  category: string;
  colors: string[];
  band: "level" | "bass" | "mid" | "treble";
  singleColor?: boolean;
};

/** 50 Phone microphone modes: the 18 built-in modes + 32 new unique audio-reactive modes. */
const phoneMusicDefs: MicModeDef[] = [
  // 18 classic built-in modes adapted for Phone microphone
  { name: "Full Color Rhythm Spectrum", category: "Spectrum", colors: rainbow, band: "level" },
  { name: "Single Color Rhythm Spectrum", category: "Spectrum", colors: ["#000000", "#7c5cff"], band: "level", singleColor: true },
  { name: "Full Color Rhythm Stars", category: "Rhythm", colors: rainbow, band: "treble" },
  { name: "Single Color Rhythm Stars", category: "Rhythm", colors: ["#000000", "#3edbff"], band: "treble", singleColor: true },
  { name: "Gradient Energy", category: "Energy", colors: rainbow, band: "bass" },
  { name: "Single Color Energy", category: "Energy", colors: ["#000000", "#ff9500"], band: "bass", singleColor: true },
  { name: "Gradient Pulse", category: "Pulse", colors: rainbow, band: "level" },
  { name: "Single Color Pulse", category: "Pulse", colors: ["#000000", "#ff2d55"], band: "level", singleColor: true },
  { name: "Full Color Ejection Forward", category: "Rhythm", colors: rainbow, band: "bass" },
  { name: "Single Color Ejection Forward", category: "Rhythm", colors: ["#000000", "#22e05a"], band: "bass", singleColor: true },
  { name: "Full Color Ejection Backward", category: "Rhythm", colors: rainbow, band: "mid" },
  { name: "Single Color Ejection Backward", category: "Rhythm", colors: ["#000000", "#2f6bff"], band: "mid", singleColor: true },
  { name: "Full Color VuMeter", category: "Spectrum", colors: ["#22e05a", "#ffd21f", "#ff2a2a"], band: "level" },
  { name: "Single Color VuMeter", category: "Spectrum", colors: ["#000000", "#1fe0ff"], band: "level", singleColor: true },
  { name: "Love & Peace", category: "Themed", colors: ["#ff2a6a", "#f4f4f4", "#2f6bff"], band: "mid" },
  { name: "Christmas", category: "Themed", colors: ["#ff2a2a", "#22e05a", "#f4f4f4"], band: "level" },
  { name: "Heartbeat", category: "Pulse", colors: ["#000000", "#ff2a4a", "#000000"], band: "bass" },
  { name: "Party", category: "Party", colors: rainbow, band: "level" },

  // 32 additional unique Phone microphone modes (total = 50)
  { name: "Bass Reactor", category: "Bass", colors: ["#ff2a2a", "#ff9500", "#ffd21f"], band: "bass" },
  { name: "Frequency Spectrum", category: "Spectrum", colors: rainbow, band: "level" },
  { name: "Neon Equalizer", category: "Spectrum", colors: ["#00f0ff", "#7c5cff", "#ff2d95"], band: "mid" },
  { name: "Beat Explosion", category: "Party", colors: ["#ffffff", "#ff2a2a", "#ffd21f"], band: "bass" },
  { name: "Heartbeat Pulse", category: "Pulse", colors: ["#550011", "#ff1a4b", "#ff8fa3"], band: "bass" },
  { name: "Vocal Glow", category: "Ambient", colors: ["#fbbf24", "#fb7185", "#c084fc"], band: "mid" },
  { name: "Deep Bass Waves", category: "Bass", colors: ["#1e3a8a", "#3b82f6", "#22d3ee"], band: "bass" },
  { name: "Rhythm Flow", category: "Rhythm", colors: ["#22e05a", "#1fe0ff", "#b53dff"], band: "level" },
  { name: "Sonic Particles", category: "Rhythm", colors: ["#f8fafc", "#38bdf8", "#818cf8"], band: "treble" },
  { name: "Frequency Rainbow", category: "Spectrum", colors: rainbow, band: "level" },
  { name: "Treble Sparks", category: "Ambient", colors: ["#e0f2fe", "#38bdf8", "#ffffff"], band: "treble" },
  { name: "Audio Vortex", category: "Party", colors: ["#7c3aed", "#ec4899", "#06b6d4"], band: "level" },
  { name: "Dual Channel Pulse", category: "Pulse", colors: ["#ff2a6d", "#1fe0ff"], band: "mid" },
  { name: "Spectral Aurora", category: "Ambient", colors: ["#10b981", "#06b6d4", "#8b5cf6"], band: "mid" },
  { name: "Dynamic Soundscape", category: "Ambient", colors: rainbow, band: "level" },
  { name: "Subwoofer Shockwave", category: "Bass", colors: ["#450a0a", "#ef4444", "#f97316"], band: "bass" },
  { name: "Kick Drum Flash", category: "Bass", colors: ["#ffffff", "#ff0055", "#7c5cff"], band: "bass" },
  { name: "Cyberpunk Equalizer", category: "Spectrum", colors: ["#ff007f", "#00f0ff", "#facc15"], band: "level" },
  { name: "Synthwave Bounce", category: "Rhythm", colors: ["#ff5e00", "#ff0080", "#6366f1"], band: "bass" },
  { name: "Acoustic Candlelight", category: "Ambient", colors: ["#ff7b00", "#ffb700", "#ffe599"], band: "mid" },
  { name: "EDM Strobe Drop", category: "Party", colors: ["#ffffff", "#00ffff", "#ff00ff"], band: "bass" },
  { name: "Lo-Fi Chill Drift", category: "Ambient", colors: ["#a78bfa", "#f472b6", "#fbbf24"], band: "mid" },
  { name: "Hi-Hat Shimmer", category: "Rhythm", colors: ["#fef08a", "#fde047", "#ffffff"], band: "treble" },
  { name: "Festival Laser", category: "Party", colors: ["#22ff66", "#00e5ff", "#ff00aa"], band: "treble" },
  { name: "Thunder Bass", category: "Bass", colors: ["#0f172a", "#38bdf8", "#ffffff"], band: "bass" },
  { name: "Plasma Beat", category: "Energy", colors: ["#ff0055", "#9b6cff", "#00e5ff"], band: "level" },
  { name: "Techno Matrix", category: "Party", colors: ["#052e16", "#22c55e", "#bbf7d0"], band: "bass" },
  { name: "Sunset Groove", category: "Ambient", colors: ["#ff4500", "#ff8c00", "#ff1493"], band: "mid" },
  { name: "Oceanic Tempo", category: "Ambient", colors: ["#0284c7", "#06b6d4", "#a5f3fc"], band: "mid" },
  { name: "Crimson Heart", category: "Pulse", colors: ["#7f1d1d", "#dc2626", "#fca5a5"], band: "bass" },
  { name: "Electric Violin", category: "Spectrum", colors: ["#c084fc", "#e879f9", "#38bdf8"], band: "treble" },
  { name: "Hypernova Drop", category: "Energy", colors: ["#fde047", "#fb7185", "#7c3aed"], band: "level" },
];

export const mobileMusicModes: Effect[] = phoneMusicDefs.map((def, index) => ({
  id: 0x200 + index,
  name: def.name,
  category: def.category,
  kind: "music",
  colors: def.colors,
  style: index,
  band: def.band,
  singleColor: def.singleColor,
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

const lerpColor = (a: Rgb, b: Rgb, t: number): Rgb => {
  const k = clamp01(t);
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
};

function samplePalette(palette: readonly Rgb[], t: number, brightnessScale = 1): Rgb {
  const pos = (((t % 1) + 1) % 1) * palette.length;
  const i0 = Math.floor(pos) % palette.length;
  const i1 = (i0 + 1) % palette.length;
  const mixed = lerpColor(palette[i0], palette[i1], pos - Math.floor(pos));
  const scale = clamp01(brightnessScale);
  return [Math.round(mixed[0] * scale), Math.round(mixed[1] * scale), Math.round(mixed[2] * scale)];
}

const EXTRA_CUSTOM_PALETTES: Rgb[][] = [
  [[255, 0, 127], [124, 58, 237], [0, 240, 255]], // Cyberpunk
  [[255, 94, 0], [255, 0, 128], [75, 0, 130]], // Synthwave
  [[255, 42, 0], [255, 149, 0], [255, 224, 102]], // Solar Flare
  [[0, 255, 213], [0, 136, 255], [0, 51, 102]], // Bioluminescent
  [[224, 247, 255], [125, 211, 252], [2, 132, 199]], // Glacier
  [[80, 0, 0], [204, 41, 0], [255, 119, 0]], // Magma
  [[255, 255, 255], [255, 210, 31], [255, 42, 109]], // Supernova
  [[6, 78, 59], [16, 185, 129], [167, 243, 208]], // Emerald Mist
  [[255, 0, 255], [0, 255, 255], [255, 255, 0]], // Neon Pulse
  [[47, 107, 255], [181, 61, 255], [255, 45, 85]], // Hyper Vortex
  [[255, 81, 47], [221, 36, 118], [255, 179, 71]], // Sunset Glow
  [[15, 23, 42], [49, 46, 129], [99, 102, 241]], // Midnight Drift
  [[255, 42, 42], [255, 210, 31], [34, 224, 90], [31, 224, 255], [181, 61, 255]], // Prism Wave
  [[30, 41, 59], [56, 189, 248], [248, 250, 252]], // Thunderstorm
  [[255, 183, 197], [255, 105, 180], [255, 240, 245]], // Sakura
  [[0, 31, 63], [0, 116, 217], [57, 204, 204]], // Deep Ocean
  [[255, 0, 0], [255, 102, 0], [255, 204, 0]], // Inferno
  [[34, 224, 90], [31, 224, 255], [139, 92, 246]], // Arctic Aurora
  [[76, 29, 149], [139, 92, 246], [236, 72, 153]], // Ultraviolet
  [[248, 250, 252], [192, 132, 252], [56, 189, 248]], // Stardust
];

/** Returns the best possible frame for controllers that only accept a whole-strip RGB command. */
export function renderCustom(style: number, seconds: number, energy: number, speed = 5): Rgb {
  const t = seconds * (0.35 + speed * 0.22);
  const e = clamp01(energy);

  if (style >= 20 && style < 40) {
    const idx = style - 20;
    const palette = EXTRA_CUSTOM_PALETTES[idx];
    // Unique wave & pulse shapes for Tawkeer_101 through Tawkeer_120
    switch (idx) {
      case 6: // Supernova flash
      case 13: // Thunderstorm flash
        return samplePalette(palette, t * 0.18, Math.pow(0.5 + 0.5 * Math.sin(t * 3.1), 4) * 0.85 + 0.15);
      case 8: // Neon Pulse crisp step
        return palette[Math.floor(t * 1.4) % palette.length];
      case 16: // Inferno flicker
        return samplePalette(palette, t * 0.6 + Math.sin(t * 5.3) * 0.15, 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 7.1)));
      case 19: // Stardust twinkle
        return samplePalette(palette, t * 0.25, 0.35 + 0.65 * Math.abs(Math.sin(t * 2.7 + Math.cos(t * 4.1))));
      default: {
        const wave = 0.5 + 0.5 * Math.sin(t * (0.7 + (idx % 5) * 0.25));
        return samplePalette(palette, t * (0.12 + (idx % 4) * 0.05) + wave * 0.25, 0.35 + 0.65 * Math.max(wave, e));
      }
    }
  }

  const s = ((style % 20) + 20) % 20;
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

/** Renders an audio-reactive whole-strip RGB frame for any of the 50 Phone microphone modes. */
export function renderMusicFrame(
  mode: Effect,
  seconds: number,
  frame: AudioFrame,
  speed = 5,
  baseRgb: Rgb = [124, 92, 255],
): Rgb {
  if (frame.level <= 0 && !frame.beat) {
    return [0, 0, 0];
  }
  const energy =
    mode.band === "bass"
      ? frame.bass
      : mode.band === "mid"
        ? frame.mid
        : mode.band === "treble"
          ? frame.treble
          : frame.level;
  const boost = clamp01(Math.max(frame.level * 0.45, energy) + (frame.beat ? 0.32 : 0));
  if (boost <= 0) {
    return [0, 0, 0];
  }
  const style = mode.style ?? 0;

  if (mode.singleColor) {
    const { h, s } = rgbToHsv(baseRgb);
    const sparkle = style === 3 && frame.beat ? 0.35 : 1;
    return hsv(h, Math.max(0.2, s * sparkle), boost);
  }

  // Classic themed palettes (Love & Peace, Christmas, Heartbeat, Party)
  if (mode.name === "Love & Peace") {
    return samplePalette([[255, 42, 106], [244, 244, 244], [47, 107, 255]], seconds * 0.35 + boost * 0.5, boost);
  }
  if (mode.name === "Christmas") {
    return samplePalette(
      [[255, 32, 32], [34, 224, 90], [244, 244, 244]],
      Math.floor(seconds * 1.5 + (frame.beat ? 1 : 0)) / 3,
      boost,
    );
  }
  if (mode.name === "Heartbeat" || mode.name === "Heartbeat Pulse" || mode.name === "Crimson Heart") {
    const val = frame.beat ? 1 : clamp01(Math.pow(Math.max(frame.bass, frame.level * 0.6), 1.3));
    return hsv(0.97 + frame.bass * 0.03, 0.92, val);
  }
  if (mode.name === "Full Color VuMeter") {
    const hue = clamp01(0.35 * (1 - boost));
    return hsv(hue, 1, boost);
  }
  if (mode.name === "Party" || mode.name === "EDM Strobe Drop" || mode.name === "Beat Explosion") {
    const hue = (seconds * (0.4 + speed * 0.1) + (frame.beat ? 0.37 : 0) + frame.treble * 0.25) % 1;
    const sat = frame.beat ? 0.4 : 1;
    return hsv(hue, sat, boost);
  }

  // Frequency-driven color shift across the remaining modes
  const spectralHue =
    ((frame.treble * 0.45 - frame.bass * 0.25 + seconds * (0.08 + speed * 0.04) + style * 0.07) % 1 + 1) % 1;
  if (style % 3 === 0) {
    return hsv(spectralHue, 0.7 + 0.3 * frame.mid, boost);
  }
  const [r, g, b] = renderCustom(style, seconds, boost, speed);
  return [Math.round(r * boost), Math.round(g * boost), Math.round(b * boost)];
}
