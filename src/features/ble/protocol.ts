import { decode } from "base-64";

export type Family = "v2" | "v3";
export type Rgb = readonly [number, number, number];

export const SERVICE_UUID = "0000ffe0-0000-1000-8000-00805f9b34fb";
export const WRITE_UUID = "0000ffe1-0000-1000-8000-00805f9b34fb";

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(n)));

export function packet(family: Family, opcode: number, ...payload: number[]) {
  return Uint8Array.from(
    family === "v2" ? [0xa0, opcode, payload.length, ...payload] : [opcode, payload.length, ...payload],
  );
}

export const effectSolid = (f: Family) => (f === "v2" ? 0xbe : 0x63);
export const effectWhite = (f: Family) => (f === "v2" ? 0xbf : 0xcc);

export const commands = {
  query: (f: Family) => packet(f, f === "v2" ? 0x70 : 0x1d),
  power: (f: Family, on: boolean) => packet(f, f === "v2" ? 0x62 : 0x0f, on ? 1 : 0),
  effect: (f: Family, id: number) => packet(f, f === "v2" ? 0x63 : 0x15, id),
  color: (f: Family, [r, g, b]: Rgb, brightness: number) =>
    packet(f, f === "v2" ? 0x69 : 0x13, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), clamp(brightness, 0, 255)),
  brightness: (f: Family, value: number) => packet(f, f === "v2" ? 0x66 : 0x12, clamp(value, 0, 255)),
  white: (f: Family, value: number) =>
    f === "v2" ? packet(f, 0x76, clamp(value, 0, 255), 0) : packet(f, 0x21, clamp(value, 0, 255), 0xff),
  speed: (f: Family, value: number) => packet(f, f === "v2" ? 0x67 : 0x14, clamp(value, 1, 10)),
  length: (value: number) => packet("v2", 0x68, clamp(value, 1, 150)),
  lightMode: (f: Family, mode: number) => packet(f, f === "v2" ? 0x6a : 0x16, clamp(mode, 0, 2)),
  sensitivity: (f: Family, value: number) => packet(f, f === "v2" ? 0x6b : 0x17, clamp(value, 1, f === "v2" ? 16 : 15)),
  audioInput: (f: Family, value: number) => packet(f, f === "v2" ? 0x6c : 0x19, clamp(value, 0, 2)),
};

export type ControllerModel = {
  name: string;
  description: string;
  family: Family;
  colors: 3 | 4;
  hasMic: boolean;
  manufacturerIds: number[];
  manufacturerPrefixes: number[][];
};

const BANLANX_IDS = [20563, 5053]; // 20563 = 0x5053 ("SP"), 5053 = 0x13BD

export const MODELS: ControllerModel[] = [
  {
    name: "SP611E",
    description: "SPI RGB music controller",
    family: "v2",
    colors: 3,
    hasMic: true,
    manufacturerIds: BANLANX_IDS,
    manufacturerPrefixes: [[0x04], [0x10], [0x11], [0x12], [0x13], [0x14], [0x15], [0x8e]],
  },
  {
    name: "SP617E",
    description: "SPI RGBW music controller",
    family: "v2",
    colors: 4,
    hasMic: true,
    manufacturerIds: BANLANX_IDS,
    manufacturerPrefixes: [[0x17]],
  },
  {
    name: "SP620E",
    description: "USB SPI RGB music controller",
    family: "v2",
    colors: 3,
    hasMic: true,
    manufacturerIds: BANLANX_IDS,
    manufacturerPrefixes: [[0x1b, 0x10]],
  },
  {
    name: "SP621E",
    description: "Mini SPI RGB controller",
    family: "v2",
    colors: 3,
    hasMic: false,
    manufacturerIds: BANLANX_IDS,
    manufacturerPrefixes: [[0x0d], [0x16]],
  },
  {
    name: "SP613E",
    description: "PWM RGB music controller",
    family: "v3",
    colors: 3,
    hasMic: true,
    manufacturerIds: [20563],
    manufacturerPrefixes: [[0x09, 0x00]],
  },
  {
    name: "SP614E",
    description: "PWM RGBW music controller",
    family: "v3",
    colors: 4,
    hasMic: true,
    manufacturerIds: [20563],
    manufacturerPrefixes: [[0x0a]],
  },
  {
    name: "SP623E",
    description: "Mini PWM RGB controller",
    family: "v3",
    colors: 3,
    hasMic: false,
    manufacturerIds: [20563],
    manufacturerPrefixes: [[0x0e, 0x00]],
  },
  {
    name: "SP624E",
    description: "Mini PWM RGBW controller",
    family: "v3",
    colors: 4,
    hasMic: false,
    manufacturerIds: [20563],
    manufacturerPrefixes: [[0x0f, 0x00]],
  },
];

function decodeManufacturerData(base64?: string | null): { companyId: number; payload: number[] } | null {
  if (!base64) return null;
  try {
    const raw = decode(base64);
    if (raw.length < 2) return null;
    const companyId = raw.charCodeAt(0) | (raw.charCodeAt(1) << 8);
    const payload: number[] = [];
    for (let i = 2; i < raw.length; i++) payload.push(raw.charCodeAt(i) & 0xff);
    return { companyId, payload };
  } catch {
    return null;
  }
}

export function detectModel(manufacturerData?: string | null, name?: string | null): ControllerModel | null {
  const mfg = decodeManufacturerData(manufacturerData);
  if (mfg) {
    const matched = MODELS.find(model =>
      model.manufacturerIds.includes(mfg.companyId) &&
      model.manufacturerPrefixes.some(prefix => prefix.every((byte, idx) => mfg.payload[idx] === byte))
    );
    if (matched) return matched;
  }
  const upper = name?.trim().toUpperCase();
  if (upper) {
    return MODELS.find(model => upper.startsWith(model.name)) ?? null;
  }
  return null;
}

export function looksLikeBanlanx(
  name?: string | null,
  manufacturerData?: string | null,
  serviceUUIDs?: string[] | null,
): boolean {
  if (detectModel(manufacturerData, name)) return true;
  const mfg = decodeManufacturerData(manufacturerData);
  if (mfg && BANLANX_IDS.includes(mfg.companyId)) return true;
  if (serviceUUIDs?.some(uuid => {
    const prefix = uuid.toLowerCase().slice(0, 8);
    return prefix === "0000ffe0" || prefix === "0000e0ff";
  })) return true;
  const upper = name?.trim().toUpperCase() ?? "";
  return upper.startsWith("SP6") || upper.startsWith("SP1") || upper.startsWith("BANLAN");
}

export type DeviceState = {
  power?: boolean;
  lightMode?: number;
  effect?: number;
  brightness?: number;
  speed?: number;
  length?: number;
  rgb?: Rgb;
  audioInput?: number;
  sensitivity?: number;
};

export class StatusAssembler {
  private pending: number[] = [];
  private total = 0;

  reset() {
    this.pending = [];
    this.total = 0;
  }

  feed(family: Family, bytes: Uint8Array): DeviceState | null {
    if (family === "v2") {
      let msg: Uint8Array | null = null;
      if (bytes.length > 5 && bytes[0] === 0x53 && bytes[1] === 0x43) {
        const packetNo = bytes[2];
        const total = bytes[3];
        if (packetNo === 1) {
          this.pending = Array.from(bytes.slice(5));
          this.total = total;
        } else if (this.pending.length > 0) {
          this.pending.push(...bytes.slice(5));
        } else {
          return null;
        }
        if (this.pending.length < this.total) return null;
        msg = Uint8Array.from(this.pending.slice(0, this.total));
        this.pending = [];
      } else if (bytes.length >= 12 && (bytes[0] === 0 || bytes[0] === 1)) {
        msg = bytes;
      } else {
        return null;
      }
      if (msg.length < 12) return null;
      return {
        power: msg[0] === 1,
        lightMode: msg[1],
        effect: msg[2],
        brightness: msg[4],
        speed: msg[5],
        length: msg[6],
        rgb: [msg[7], msg[8], msg[9]],
        audioInput: msg[10],
        sensitivity: msg[11],
      };
    }

    if (bytes.length < 3) return null;
    const packetNo = bytes[0];
    if (packetNo === 1) {
      this.total = bytes[1];
      this.pending = Array.from(bytes.slice(3));
    } else if (this.pending.length > 0) {
      this.pending.push(...bytes.slice(2));
    } else {
      return null;
    }
    if (this.pending.length < this.total) return null;
    const msg = Uint8Array.from(this.pending.slice(0, this.total));
    this.pending = [];
    if (msg.length < 10) return null;
    return {
      power: msg[0] === 1,
      brightness: msg[1],
      speed: msg[2],
      effect: msg[4],
      lightMode: msg[5],
      rgb: [msg[6], msg[7], msg[8]],
      sensitivity: msg[9],
    };
  }
}

export const hexToRgb = (hex: string): Rgb => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

export const rgbToHex = ([r, g, b]: Rgb) =>
  `#${[r, g, b].map(x => clamp(x, 0, 255).toString(16).padStart(2, "0")).join("")}`;

export function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return `#${clean.split("").map(c => c + c).join("").toLowerCase()}`;
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return `#${clean.toLowerCase()}`;
  }
  return null;
}

/** h in [0, 360], s in [0, 1], v in [0, 1] -> [r, g, b] in 0..255 */
export function hsvToRgb(h: number, s: number, v: number): Rgb {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(1, s));
  const val = Math.max(0, Math.min(1, v));
  const c = val * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = val - c;
  let r = 0, g = 0, b = 0;
  if (hue < 60) [r, g, b] = [c, x, 0];
  else if (hue < 120) [r, g, b] = [x, c, 0];
  else if (hue < 180) [r, g, b] = [0, c, x];
  else if (hue < 240) [r, g, b] = [0, x, c];
  else if (hue < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

/** [r, g, b] in 0..255 -> { h: 0..360, s: 0..1, v: 0..1 } */
export function rgbToHsv([r, g, b]: Rgb): { h: number; s: number; v: number } {
  const rn = r / 255, gn = g / 255, bn = b / 255;
  const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}
