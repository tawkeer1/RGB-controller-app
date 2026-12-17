import AudioRecord from "react-native-audio-record";
import { decode } from "base-64";
import { NativeModules, PermissionsAndroid, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";

type MicServiceNative = {
  start: () => Promise<boolean>;
  stop: () => Promise<boolean>;
};

const micService = NativeModules.MicService as MicServiceNative | undefined;

export type AudioFrame = { level: number; bass: number; mid: number; treble: number; beat: boolean };
const clamp = (n: number) => Math.max(0, Math.min(1, n));

class DbAgc {
  private peak = -30;
  private floor = -60;

  reset() {
    this.peak = -30;
    this.floor = -60;
  }

  process(db: number, dt: number): number {
    this.peak = Math.max(db, this.peak - 4 * dt);
    this.floor = Math.min(db, this.floor + 6 * dt);
    const span = Math.max(this.peak - this.floor, 12);
    return clamp((db - (this.peak - span)) / span);
  }
}

/** Microphone PCM capture with dB-domain AGC so LEDs react cleanly at any music volume. */
export class MicrophoneAnalyser {
  private callback: ((frame: AudioFrame) => void) | null = null;
  private agcLevel = new DbAgc();
  private agcBass = new DbAgc();
  private agcMid = new DbAgc();
  private agcTreble = new DbAgc();
  private envLevel = 0;
  private lastEnergy = 0;
  private sensitivity = 10; // 1..16
  private started = false;
  private listenerAttached = false;
  private lastEmitAt = 0;

  setSensitivity(value: number) {
    this.sensitivity = Math.max(1, Math.min(16, Math.round(value)));
  }

  async start(callback: (frame: AudioFrame) => void) {
    if (Constants.executionEnvironment === ExecutionEnvironment.StoreClient) {
      throw new Error("Phone microphone mode requires a development build or APK (not available in Expo Go).");
    }
    if (Platform.OS === "android") {
      const granted = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        throw new Error("Microphone permission was denied.");
      }
      if (Number(Platform.Version) >= 33 && PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS) {
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => undefined);
      }
    }
    await this.stopAsync();
    this.callback = callback;
    this.agcLevel.reset();
    this.agcBass.reset();
    this.agcMid.reset();
    this.agcTreble.reset();
    this.envLevel = 0;
    this.lastEnergy = 0;
    this.lastEmitAt = 0;

    if (Platform.OS === "android") {
      await micService?.start().catch(() => undefined);
    }

    AudioRecord.init({
      sampleRate: 16000,
      channels: 1,
      bitsPerSample: 16,
      audioSource: 1, // MediaRecorder.AudioSource.MIC (avoids VOICE_RECOGNITION music suppression)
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
      void AudioRecord.stop();
    } catch {
      // Ignore stop errors if recorder was not active.
    }
    if (Platform.OS === "android") {
      void micService?.stop().catch(() => undefined);
    }
  }

  private async stopAsync() {
    this.callback = null;
    if (!this.started) return;
    this.started = false;
    try {
      await Promise.race([
        AudioRecord.stop(),
        new Promise<void>(resolve => setTimeout(resolve, 400)),
      ]);
    } catch {
      // Ignore stop errors if recorder was not active.
    }
    if (Platform.OS === "android") {
      await micService?.stop().catch(() => undefined);
    }
  }

  private onData = (base64: string) => {
    if (!this.started || !this.callback) return;
    const now = Date.now();
    const elapsedMs = this.lastEmitAt ? now - this.lastEmitAt : 55;
    if (this.lastEmitAt && elapsedMs < 50) return;
    this.lastEmitAt = now;
    const dt = Math.max(0.02, Math.min(0.25, elapsedMs / 1000));

    const raw = decode(base64);
    const totalSamples = Math.floor(raw.length / 2);
    if (!totalSamples) return;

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

    const meanSq = sum / count;
    const rmsDb = 10 * Math.log10(meanSq + 1e-12);
    const silent = rmsDb < -65;

    const bandPower = (from: number, to: number, binStep = 1) => {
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
        power += (re * re + im * im) / (count * count);
        bins++;
      }
      return power / Math.max(1, bins);
    };

    const gate = 0.7 * ((16 - this.sensitivity) / 15);
    const applyGate = (v: number) => clamp((v - gate) / Math.max(0.15, 1 - gate));

    const rawLevel = silent ? 0 : applyGate(this.agcLevel.process(rmsDb, dt));
    const tau = rawLevel > this.envLevel ? 0.025 : 0.16;
    this.envLevel += (rawLevel - this.envLevel) * (1 - Math.exp(-dt / tau));

    const bassDb = 10 * Math.log10(bandPower(1, 4, 1) + 1e-12);
    const midDb = 10 * Math.log10(bandPower(4, 16, 2) + 1e-12);
    const trebleDb = 10 * Math.log10(bandPower(16, 48, 4) + 1e-12);

    const bass = silent ? 0 : applyGate(this.agcBass.process(bassDb, dt));
    const mid = silent ? 0 : applyGate(this.agcMid.process(midDb, dt));
    const treble = silent ? 0 : applyGate(this.agcTreble.process(trebleDb, dt));

    const beat = this.envLevel > 0.45 && this.envLevel > this.lastEnergy * 1.25;
    this.lastEnergy = this.lastEnergy * 0.8 + this.envLevel * 0.2;

    this.callback?.({ level: this.envLevel, bass, mid, treble, beat });
  };
}
