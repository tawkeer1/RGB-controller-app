import { BleManager, Device, State, Subscription } from "react-native-ble-plx";
import { NativeModules, PermissionsAndroid, Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { decode, encode } from "base-64";

const micService = NativeModules.MicService as { delay?: (ms: number) => Promise<void> } | undefined;

export function backgroundDelay(ms: number): Promise<void> {
  if (Platform.OS === "android" && micService?.delay) {
    return micService.delay(ms).catch(() => new Promise(resolve => setTimeout(resolve, ms)));
  }
  return new Promise(resolve => setTimeout(resolve, ms));
}
import {
  commands,
  detectModel,
  DeviceState,
  effectSolid,
  Family,
  looksLikeBanlanx,
  Rgb,
  SERVICE_UUID,
  StatusAssembler,
  WRITE_UUID,
} from "./protocol";

const asBase64 = (bytes: Uint8Array) => encode(String.fromCharCode(...bytes));

function fromBase64(b64: string): Uint8Array {
  const raw = decode(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i) & 0xff;
  return out;
}

export type FoundDevice = Pick<Device, "id" | "name" | "localName" | "rssi" | "serviceUUIDs" | "manufacturerData"> & {
  family: Family;
  compatible: boolean;
  model: string | null;
};

type QueueItem = {
  key: string | null;
  data: Uint8Array;
  ordered: boolean;
  resolve: () => void;
  reject: (err: Error) => void;
};

const STREAM_INTERVAL_MS = 50;
const COMMAND_GAP_MS = 120;

export class LedBleClient {
  // Do not construct this at module load: Expo Go or an outdated development build does
  // not contain the native bridge. Deferring it lets the UI report a useful connection error.
  private ble: BleManager | null = null;
  private device: Device | null = null;
  private writeService: string = SERVICE_UUID;
  private writeCharacteristic: string = WRITE_UUID;
  private writeWithoutResponse = false;
  private disconnectSub: Subscription | null = null;
  private notifySub: Subscription | null = null;
  private assembler = new StatusAssembler();
  private stateListeners = new Set<(state: DeviceState) => void>();
  private disconnectListeners = new Set<(reason?: string) => void>();

  private queue: QueueItem[] = [];
  private draining = false;
  private lastWriteAt = 0;
  private nextGapMs = 0;
  private poweredOn = false;
  private singleModeReady = false;
  private solidModeReady = false;
  private controllerMicReady = false;

  family: Family = "v2";
  modelName: string | null = null;

  private get manager() {
    return (this.ble ??= new BleManager());
  }

  private isExpoGo() {
    return Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
  }

  onState(listener: (state: DeviceState) => void) {
    this.stateListeners.add(listener);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  onDisconnect(listener: (reason?: string) => void) {
    this.disconnectListeners.add(listener);
    return () => {
      this.disconnectListeners.delete(listener);
    };
  }

  async requestPermissions() {
    if (Platform.OS !== "android") return true;
    const permissions =
      Number(Platform.Version) >= 31
        ? [PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN, PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT]
        : [
            PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
            PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION,
          ];
    const result = await PermissionsAndroid.requestMultiple(permissions);
    return permissions.every(permission => result[permission] === PermissionsAndroid.RESULTS.GRANTED);
  }

  private async waitForBluetooth(timeoutMs = 4_000) {
    const current = await this.manager.state();
    if (current === State.PoweredOn) return;
    await new Promise<void>((resolve, reject) => {
      let subscription: { remove: () => void } | null = null;
      const timeout = setTimeout(() => {
        subscription?.remove();
        reject(new Error("Turn on Bluetooth and try again."));
      }, timeoutMs);
      subscription = this.manager.onStateChange(state => {
        if (state === State.PoweredOn) {
          clearTimeout(timeout);
          subscription?.remove();
          resolve();
        } else if (state === State.PoweredOff || state === State.Unauthorized) {
          clearTimeout(timeout);
          subscription?.remove();
          reject(
            new Error(
              state === State.Unauthorized
                ? "Bluetooth permission was denied."
                : "Turn on Bluetooth and try again.",
            ),
          );
        }
      }, true);
    });
  }

  async scan(onDevice: (device: FoundDevice) => void, onError: (message: string) => void) {
    if (this.isExpoGo()) {
      throw new Error(
        "BLE cannot run inside Expo Go because Expo Go does not include react-native-ble-plx. Run a development build (`npx expo run:android`) or install an EAS build APK.",
      );
    }
    if (!(await this.requestPermissions())) {
      throw new Error("Bluetooth permission was denied. Enable Nearby devices / Bluetooth permission in Settings.");
    }
    await this.waitForBluetooth();
    const seen = new Map<string, { found: FoundDevice; updatedAt: number }>();

    await this.manager.startDeviceScan(null, { allowDuplicates: true }, (error, device) => {
      if (error) {
        onError(error.message);
        return;
      }
      if (!device) return;
      const name = device.localName || device.name || null;
      const model = detectModel(device.manufacturerData, name);
      const found: FoundDevice = {
        ...device,
        name: device.name ?? name,
        localName: device.localName ?? name,
        family: model?.family ?? "v2",
        compatible: looksLikeBanlanx(name, device.manufacturerData, device.serviceUUIDs),
        model: model?.name ?? null,
      };
      const prev = seen.get(device.id);
      const now = Date.now();
      if (
        prev &&
        prev.found.name === found.name &&
        prev.found.localName === found.localName &&
        prev.found.model === found.model &&
        prev.found.compatible === found.compatible &&
        (prev.found.rssi === found.rssi || now - prev.updatedAt < 1200)
      ) {
        return;
      }
      seen.set(device.id, { found, updatedAt: now });
      onDevice(found);
    });
  }

  stopScan() {
    this.ble?.stopDeviceScan();
  }

  async connect(id: string, family: Family = "v2", modelName: string | null = null) {
    this.stopScan();
    if (this.device) {
      await this.disconnect().catch(() => undefined);
    }
    this.family = family;
    this.modelName = modelName;
    this.poweredOn = false;
    this.singleModeReady = false;
    this.solidModeReady = false;
    this.controllerMicReady = false;
    this.assembler.reset();

    const connected = await this.manager.connectToDevice(id, { timeout: 15_000 });
    this.device = connected;

    try {
      await connected.discoverAllServicesAndCharacteristics();
      const notifyTarget = await this.resolveCharacteristics(connected);

      this.disconnectSub = connected.onDisconnected((_err, dev) => {
        if (this.device?.id === dev?.id || this.device?.id === id) {
          this.cleanupConnection("Connection lost.");
        }
      });

      let stateReceived = false;
      if (notifyTarget) {
        this.notifySub = connected.monitorCharacteristicForService(
          notifyTarget.serviceUUID,
          notifyTarget.uuid,
          (error, characteristic) => {
            if (error || !characteristic?.value) return;
            const bytes = fromBase64(characteristic.value);
            const parsed = this.assembler.feed(this.family, bytes);
            if (parsed) {
              stateReceived = true;
              this.stateListeners.forEach(fn => fn(parsed));
            }
          },
        );
      }

      if (!modelName && notifyTarget) {
        // Unknown model: probe v2 then v3 and let whichever responds win.
        await this.writeImmediate(commands.query(this.family));
        await new Promise(r => setTimeout(r, 450));
        if (!stateReceived && this.device) {
          const alt: Family = this.family === "v2" ? "v3" : "v2";
          this.assembler.reset();
          this.family = alt;
          await this.writeImmediate(commands.query(alt)).catch(() => undefined);
          await new Promise(r => setTimeout(r, 450));
          if (!stateReceived) {
            this.family = family;
            this.assembler.reset();
          }
        }
      } else {
        await this.write(commands.query(this.family)).catch(() => undefined);
      }

      return connected;
    } catch (error) {
      await this.cleanupConnection();
      throw error;
    }
  }

  private async resolveCharacteristics(device: Device) {
    const preferred = await device.characteristicsForService(SERVICE_UUID).catch(() => []);
    const writable =
      preferred.find(
        c =>
          c.uuid.toUpperCase() === WRITE_UUID.toUpperCase() &&
          (c.isWritableWithoutResponse || c.isWritableWithResponse),
      ) ??
      preferred.find(c => c.isWritableWithoutResponse || c.isWritableWithResponse);

    let notify =
      preferred.find(c => c.uuid.toUpperCase() === WRITE_UUID.toUpperCase() && c.isNotifiable) ??
      preferred.find(c => c.isNotifiable) ??
      null;

    if (writable) {
      this.writeService = writable.serviceUUID;
      this.writeCharacteristic = writable.uuid;
      this.writeWithoutResponse = writable.isWritableWithoutResponse;
      return notify;
    }

    const services = await device.services();
    for (const service of services) {
      const characteristics = await device.characteristicsForService(service.uuid).catch(() => []);
      const fallback = characteristics.find(c => c.isWritableWithoutResponse || c.isWritableWithResponse);
      if (fallback) {
        this.writeService = fallback.serviceUUID;
        this.writeCharacteristic = fallback.uuid;
        this.writeWithoutResponse = fallback.isWritableWithoutResponse;
        notify = characteristics.find(c => c.isNotifiable) ?? null;
        return notify;
      }
    }
    throw new Error("No writable characteristic: this is not a compatible controller.");
  }

  private cleanupConnection(notifyReason?: string) {
    this.disconnectSub?.remove();
    this.disconnectSub = null;
    this.notifySub?.remove();
    this.notifySub = null;
    this.device = null;
    this.poweredOn = false;
    this.singleModeReady = false;
    this.solidModeReady = false;
    this.controllerMicReady = false;
    this.assembler.reset();
    const pending = this.queue.splice(0, this.queue.length);
    pending.forEach(item => item.reject(new Error(notifyReason || "Disconnected.")));
    if (notifyReason) {
      this.disconnectListeners.forEach(fn => fn(notifyReason));
    }
  }

  async disconnect() {
    const target = this.device;
    this.cleanupConnection();
    if (target) {
      await this.manager.cancelDeviceConnection(target.id).catch(() => undefined);
    }
  }

  get connected() {
    return this.device !== null;
  }

  setFamily(family: Family) {
    this.family = family;
    this.singleModeReady = false;
    this.solidModeReady = false;
    this.controllerMicReady = false;
    this.assembler.reset();
  }

  private async writeImmediate(data: Uint8Array) {
    if (!this.device) throw new Error("Connect an LED controller first.");
    const payload = asBase64(data);
    if (this.writeWithoutResponse) {
      await this.device.writeCharacteristicWithoutResponseForService(
        this.writeService,
        this.writeCharacteristic,
        payload,
      );
    } else {
      await Promise.race([
        this.device.writeCharacteristicWithResponseForService(
          this.writeService,
          this.writeCharacteristic,
          payload,
        ),
        backgroundDelay(1500).then(() => {
          throw new Error("Bluetooth write timed out.");
        }),
      ]);
    }
    this.lastWriteAt = Date.now();
  }

  /** Queues a BLE write. Keyed writes coalesce: only the latest pending value for `key` is sent. */
  write(data: Uint8Array, key: string | null = null): Promise<void> {
    if (!this.device) return Promise.reject(new Error("Connect an LED controller first."));
    const ordered = key === null;
    if (key !== null) {
      const existing = this.queue.find(item => item.key === key);
      if (existing) {
        existing.data = data;
        // Resolve the superseded caller cleanly and attach promise to the pending write.
        return new Promise<void>((resolve, reject) => {
          const prevResolve = existing.resolve;
          const prevReject = existing.reject;
          existing.resolve = () => {
            prevResolve();
            resolve();
          };
          existing.reject = err => {
            prevReject(err);
            reject(err);
          };
        });
      }
    }
    return new Promise<void>((resolve, reject) => {
      this.queue.push({ key, data, ordered, resolve, reject });
      if (!this.draining) {
        void this.drainQueue();
      }
    });
  }

  private async drainQueue() {
    if (this.draining) return;
    this.draining = true;
    try {
      while (this.queue.length > 0 && this.device) {
        const waitMs = this.lastWriteAt + this.nextGapMs - Date.now();
        if (waitMs > 0) {
          await backgroundDelay(waitMs);
        }
        const item = this.queue.shift();
        if (!item) continue;
        try {
          await this.writeImmediate(item.data);
          this.nextGapMs = item.ordered ? COMMAND_GAP_MS : STREAM_INTERVAL_MS;
          item.resolve();
        } catch (err) {
          const error = err instanceof Error ? err : new Error("Bluetooth write failed.");
          item.reject(error);
        }
      }
    } finally {
      this.draining = false;
    }
  }

  drop(key: string) {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.queue[i].key === key) {
        const [removed] = this.queue.splice(i, 1);
        removed.resolve();
      }
    }
  }

  private ensureOn() {
    if (!this.device || this.poweredOn) return;
    this.poweredOn = true;
    this.write(commands.power(this.family, true)).catch(() => undefined);
  }

  private ensureSingleMode() {
    if (!this.device) return;
    this.ensureOn();
    if (!this.singleModeReady) {
      this.singleModeReady = true;
      this.write(commands.lightMode(this.family, 0)).catch(() => undefined);
    }
  }

  /** Switches the controller out of any dynamic/music effect into solid-color mode so color frames take effect. */
  ensureSolidMode() {
    if (!this.device) return;
    this.ensureSingleMode();
    if (!this.solidModeReady) {
      this.solidModeReady = true;
      this.write(commands.effect(this.family, effectSolid(this.family))).catch(() => undefined);
    }
  }

  ensureControllerMic(sensitivity?: number) {
    if (!this.device) return;
    this.ensureSingleMode();
    if (!this.controllerMicReady) {
      this.controllerMicReady = true;
      this.write(commands.audioInput(this.family, 0)).catch(() => undefined);
    }
    if (sensitivity !== undefined) {
      this.write(commands.sensitivity(this.family, sensitivity), "sensitivity").catch(() => undefined);
    }
  }

  query() {
    return this.write(commands.query(this.family));
  }

  setPower(on: boolean) {
    this.poweredOn = on;
    if (!on) {
      this.singleModeReady = false;
      this.solidModeReady = false;
      this.drop("color");
    }
    return this.write(commands.power(this.family, on));
  }

  setColor(rgb: Rgb, brightness: number, key: string | null = "color") {
    this.ensureSolidMode();
    return this.write(commands.color(this.family, rgb, brightness), key);
  }

  setBrightness(value: number) {
    return this.write(commands.brightness(this.family, value), "brightness");
  }

  setWhite(value: number) {
    return this.write(commands.white(this.family, value), "white");
  }

  setEffect(id: number) {
    this.ensureSingleMode();
    const isSolid = id === effectSolid(this.family);
    this.solidModeReady = isSolid;
    if (!isSolid) {
      this.drop("color");
    }
    return this.write(commands.effect(this.family, id));
  }

  setSpeed(value: number) {
    return this.write(commands.speed(this.family, value), "speed");
  }

  setLength(value: number) {
    return this.family === "v2" ? this.write(commands.length(value), "length") : Promise.resolve();
  }

  setSensitivity(value: number) {
    return this.write(commands.sensitivity(this.family, value), "sensitivity");
  }

  setAudioInput(value: number) {
    this.controllerMicReady = value === 0;
    return this.write(commands.audioInput(this.family, value));
  }
}
