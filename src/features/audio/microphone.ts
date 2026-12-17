import AudioRecord from "react-native-audio-record";
import { decode } from "base-64";
import { PermissionsAndroid, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";

export type AudioFrame = { level: number; bass: number; mid: number; treble: number; beat: boolean };
const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** Microphone PCM capture plus a deliberately small analyser suitable for 15–20 LED frames/sec. */
export class MicrophoneAnalyser {
  private callback: ((frame: AudioFrame) => void) | null = null;
  private floor = 0.01;
  private peak = 0.1;
  private lastEnergy = 0;
  private started = false;
  private listenerAttached = false;
  private lastEmitAt = 0;

  async start(callback: (frame: AudioFrame) => void) {
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      throw new Error("Phone microphone mode requires a development build or APK (not available in Expo Go).");
    }
    if (Platform.OS === "android") {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error("Microphone permission was denied.");
      }
    }
    this.stop();
    this.callback = callback;
    this.floor = 0.01;
    this.peak = 0.1;
    this.lastEnergy = 0;
    this.lastEmitAt = 0;
    AudioRecord.init({
      sampleRate: 16000,
      channels: 1,
      bitsPerSample: 16,
      audioSource: 6,
      wavFile: "led-controller.wav",
    });
    if (!this.listenerAttached) {
      AudioRecord.on("data", this.onData);
      this.listenerAttached = true;
    }
    AudioRecord.start();
    this.started = true;
  }

  stop() {
    this.callback = null;
    if (!this.started) return;
    this.started = false;
    try {
      AudioRecord.stop();
    } catch {
      // Ignore stop errors if recorder was not active.
    }
  }

  private onData = (base64: string) => {
    if (!this.started || !this.callback) return;
    const now = Date.now();
    if (now - this.lastEmitAt < 50) return;
    this.lastEmitAt = now;

    const raw = decode(base64);
    const totalSamples = Math.floor(raw.length / 2);
    if (!totalSamples) return;

    // Downsample / window up to 128 samples so DFT runs smoothly on the JS thread.
    const step = Math.max(1, Math.floor(totalSamples / 128));
    const count = Math.min(128, Math.floor(totalSamples / step));
    if (!count) return;

    const samples = new Float32Array(count);
    let sum = 0;
    for (let i = 0; i < count; i++) {
      const byteIdx = i * step * 2;
      const lo = raw.charCodeAt(byteIdx);
      const hi = raw.charCodeAt(byteIdx + 1);
      const signed = ((hi << 8) | lo) << 16 >> 16;
      const s = signed / 32768;
      samples[i] = s;
      sum += s * s;
    }

    const rms = Math.sqrt(sum / count);
    this.floor = Math.min(rms, this.floor + 0.0005);
    this.peak = Math.max(rms, this.peak * 0.995);
    const level = clamp((rms - this.floor) / Math.max(0.02, this.peak - this.floor));

    const band = (from: number, to: number, binStep = 1) => {
      let power = 0;
      let bins = 0;
      for (let k = from; k < to; k += binStep) {
        let re = 0;
        let im = 0;
        const w = (2 * Math.PI * k) / count;
        for (let n = 0; n < count; n++) {
          const angle = w * n;
          re += samples[n] * Math.cos(angle);
          im -= samples[n] * Math.sin(angle);
        }
        power += re * re + im * im;
        bins++;
      }
      return Math.sqrt(power / Math.max(1, bins)) / count;
    };

    const bass = clamp(band(1, 4, 1) * 8);
    const mid = clamp(band(4, 16, 2) * 8);
    const treble = clamp(band(16, 48, 4) * 8);
    const beat = level > 0.55 && level > this.lastEnergy * 1.35;
    this.lastEnergy = this.lastEnergy * 0.82 + level * 0.18;
    this.callback?.({ level, bass, mid, treble, beat });
  };
}
