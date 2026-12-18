# LED Controller Mobile

A React Native / Expo Bluetooth LE (BLE) controller app for **BanlanX** LED strip controllers (**SP611E, SP613E, SP614E, SP617E, SP620E, SP621E, SP623E, SP624E**).

> Unofficial project, not affiliated with BanlanX / SPLED.

---

## Preview

| Devices | Color | Effects | Custom | Music |
| :---: | :---: | :---: | :---: | :---: |
| <img src="./src/imges/Image4.jpeg" width="160" alt="Devices screen" /> | <img src="./src/imges/image5.jpeg" width="160" alt="Color picker screen" /> | <img src="./src/imges/Image3.jpeg" width="160" alt="Effects screen" /> | <img src="./src/imges/Image2.jpeg" width="160" alt="Custom effects screen" /> | <img src="./src/imges/Image1.jpeg" width="160" alt="Music sync screen" /> |

## Try the App

- [Download Android APK](https://drive.google.com/file/d/1PYp-_614QI_AkJWBCTfEubsdvX91GGZb/view?usp=drivesdk)

## Features

- **Bluetooth LE Discovery & Control:** Automatic BanlanX v2/v3 model detection, power ON/OFF toggle, disconnect support, manual protocol switcher, and a coalescing BLE write queue for smooth, lag-free slider updates.
- **Color Picker:** Interactive Hue, Saturation, and Brightness sliders, live RGB & editable `#RRGGBB` Hex input, 18 color presets, and saved favorite swatches.
- **Built-in Controller Effects:** All 142 BanlanX v2 effects and 21 BanlanX v3 effects with category filter pills, search, active effect highlighting, speed, and effect length sliders.
- **Custom Effects:** 120 app-rendered animations (`Tawkeer_1`–`Tawkeer_120`) across unique motion profiles and palettes.
- **Music Reactive Modes:** 50 real-time phone-microphone modes (including background listening on Android via a microphone foreground service) with bass, mid, treble, beat detection, and noise-gated silence cutoff.

---

## Supported Controllers

| Family | Models | Wire Format |
|---|---|---|
| **BanlanX v2** (SPI) | `SP611E`, `SP617E`, `SP620E`, `SP621E` | `A0 <opcode> <length> <payload>` |
| **BanlanX v3** (PWM) | `SP613E`, `SP614E`, `SP623E`, `SP624E` | `<opcode> <length> <payload>` |

> **Note:** BanlanX controllers only accept one Bluetooth connection at a time. Make sure the official BanlanX app is closed before scanning.

---

## Installation & Running

> **Important:** This app uses native Bluetooth (`react-native-ble-plx`) and live microphone PCM capture (`react-native-audio-record`), so it **cannot run in Expo Go**. Test on a **physical Android or iOS device** using a build below.

### Option 1: Build & Run Locally on Expo Go(Simplest way to test locally)
Download expo go from playstore
```bash
npm install
npx expo prebuild --clean
npx expo start -c
```
Open Expo Go on phone and scan QR code which you get on terminal

### Option 2: Build an Android APK on Expo Cloud (EAS)

1. Install EAS CLI and log in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Install project dependencies:
   ```bash
   npm install
   ```
3. Build a standalone `.apk` (`preview` profile):
   ```bash
   eas build --platform android --profile preview
   ```
   *(Or use `--profile development` to build a dev-client APK for live reload with `npm start`.)*
4. Download the `.apk` from the link or QR code shown by EAS and install it on your Android phone.

### Option 3: Build & Run Locally via USB

```bash
npm install
npx expo prebuild
npx expo run:android
# or on macOS for iOS:
npx expo run:ios
```
---

## Permissions

When opening the app for the first time, allow:
- **Nearby devices / Bluetooth** (required for scanning and connecting to your LED controller)
- **Microphone** (only required when using Phone Microphone music modes)

---

## Development Checks

```bash
npm run typecheck
```
